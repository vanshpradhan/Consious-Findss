-- 1. Create public buckets if they don't exist
insert into storage.buckets (id, name, public)
values 
  ('product-images', 'product-images', true),
  ('category-images', 'category-images', true)
on conflict (id) do nothing;

-- 2. Allow public read access to all files in both buckets
create policy "Public Product Images Select"
  on storage.objects for select
  using ( bucket_id = 'product-images' );

create policy "Public Category Images Select"
  on storage.objects for select
  using ( bucket_id = 'category-images' );

-- 3. Allow admins to insert/upload images
create policy "Admin Product Images Insert"
  on storage.objects for insert
  with check (
    bucket_id = 'product-images' 
    and auth.role() = 'authenticated'
    and public.is_admin()
  );

create policy "Admin Category Images Insert"
  on storage.objects for insert
  with check (
    bucket_id = 'category-images' 
    and auth.role() = 'authenticated'
    and public.is_admin()
  );

-- 4. Allow admins to update/delete images
create policy "Admin Product Images Update"
  on storage.objects for update
  using (
    bucket_id = 'product-images' 
    and auth.role() = 'authenticated'
    and public.is_admin()
  );

create policy "Admin Category Images Update"
  on storage.objects for update
  using (
    bucket_id = 'category-images' 
    and auth.role() = 'authenticated'
    and public.is_admin()
  );

create policy "Admin Product Images Delete"
  on storage.objects for delete
  using (
    bucket_id = 'product-images' 
    and auth.role() = 'authenticated'
    and public.is_admin()
  );

create policy "Admin Category Images Delete"
  on storage.objects for delete
  using (
    bucket_id = 'category-images' 
    and auth.role() = 'authenticated'
    and public.is_admin()
  );
