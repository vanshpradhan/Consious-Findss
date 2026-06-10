-- Enable UUID extension
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- Create Profiles Table
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  provider text,
  phone text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- Enable RLS on profiles
alter table public.profiles enable row level security;

-- 1. Create User Roles Table
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade unique,
  role text not null check (role in ('admin', 'customer')),
  created_at timestamptz default now()
);

-- Enable RLS on user_roles
alter table public.user_roles enable row level security;

-- 2. Create helper to check if current user is admin
create or replace function public.is_admin()
returns boolean as $$
begin
  return exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
end;
$$ language plpgsql security definer;

-- Trigger to automatically create role and profile entries for new auth users
create or replace function public.handle_new_user()
returns trigger as $$
begin
  -- 1. Insert user role
  insert into public.user_roles (user_id, role)
  values (
    new.id,
    case 
      when new.email = 'admin@conciousfinds.com' or new.raw_user_meta_data->>'role' = 'admin' then 'admin'
      else 'customer'
    end
  )
  on conflict (user_id) do nothing;

  -- 2. Insert profile
  insert into public.profiles (id, full_name, email, avatar_url, provider)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      split_part(new.email, '@', 1)
    ),
    new.email,
    coalesce(
      new.raw_user_meta_data->>'avatar_url',
      new.raw_user_meta_data->>'picture',
      'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y'
    ),
    new.raw_app_meta_data->>'provider'
  )
  on conflict (id) do nothing;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 3. Create Categories Table
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  handle text unique not null,
  description text,
  banner_image text,
  thumbnail text,
  display_order integer default 0,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable RLS on categories
alter table public.categories enable row level security;

-- 4. Create Products Table
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text unique not null,
  description text,
  short_description text,
  brand text,
  sku text,
  price numeric(10, 2) not null default 0.00,
  discount_price numeric(10, 2),
  stock integer not null default 0,
  weight numeric(10, 2) default 0.00,
  tags text[] default '{}',
  featured boolean default false,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable RLS on products
alter table public.products enable row level security;

-- 5. Create Product Images Table
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  image_url text not null,
  created_at timestamptz default now()
);

-- Enable RLS on product_images
alter table public.product_images enable row level security;

-- 6. Create Orders Table
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  customer_email text not null,
  customer_name text not null,
  items jsonb not null, -- [{ product_id, quantity, name, price, image }]
  total_amount numeric(10, 2) not null,
  currency text default 'INR',
  payment_status text default 'pending', -- pending, paid, failed
  payment_id text, -- Razorpay Payment ID
  order_id text, -- Razorpay Order ID
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable RLS on orders
alter table public.orders enable row level security;


-- ==========================================
-- ROW LEVEL SECURITY POLICIES
-- ==========================================

-- User Roles Policies
drop policy if exists "Allow read of own user role" on public.user_roles;
create policy "Allow read of own user role"
  on public.user_roles for select
  using (auth.uid() = user_id or is_admin());

drop policy if exists "Allow admin full control of user roles" on public.user_roles;
create policy "Allow admin full control of user roles"
  on public.user_roles for all
  using (is_admin());

-- Profiles Policies
drop policy if exists "Allow public read of profiles" on public.profiles;
create policy "Allow public read of profiles"
  on public.profiles for select
  using (true);

drop policy if exists "Allow users to update their own profile" on public.profiles;
create policy "Allow users to update their own profile"
  on public.profiles for update
  using (auth.uid() = id or is_admin());

drop policy if exists "Allow users to insert their own profile" on public.profiles;
create policy "Allow users to insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Categories Policies
drop policy if exists "Allow public read of active categories" on public.categories;
create policy "Allow public read of active categories"
  on public.categories for select
  using (is_active = true or is_admin());

drop policy if exists "Allow admin full control of categories" on public.categories;
create policy "Allow admin full control of categories"
  on public.categories for all
  using (is_admin());

-- Products Policies
drop policy if exists "Allow public read of active and in-stock products" on public.products;
create policy "Allow public read of active and in-stock products"
  on public.products for select
  using ((is_active = true and stock > 0) or is_admin());

drop policy if exists "Allow admin full control of products" on public.products;
create policy "Allow admin full control of products"
  on public.products for all
  using (is_admin());

-- Product Images Policies
drop policy if exists "Allow public read of product images" on public.product_images;
create policy "Allow public read of product images"
  on public.product_images for select
  using (true);

drop policy if exists "Allow admin full control of product images" on public.product_images;
create policy "Allow admin full control of product images"
  on public.product_images for all
  using (is_admin());

-- Orders Policies
drop policy if exists "Allow users to view own orders" on public.orders;
create policy "Allow users to view own orders"
  on public.orders for select
  using (auth.uid() = user_id or is_admin());

drop policy if exists "Allow anyone to insert orders (checkout)" on public.orders;
create policy "Allow anyone to insert orders (checkout)"
  on public.orders for insert
  with check (true);

drop policy if exists "Allow admin full control of orders" on public.orders;
create policy "Allow admin full control of orders"
  on public.orders for all
  using (is_admin());
