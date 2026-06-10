const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Load environment variables if available
require('dotenv').config({ path: path.join(__dirname, '../.env.local') });

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('==================================================================');
  console.error('  ERROR: Supabase credentials are missing!                        ');
  console.error('  Please add the following to your .env.local file:               ');
  console.error('  SUPABASE_URL=your-project-url                                   ');
  console.error('  SUPABASE_SERVICE_ROLE_KEY=your-service-role-key                 ');
  console.error('==================================================================');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const catalogPath = path.join(__dirname, '../products_catalog.json');
if (!fs.existsSync(catalogPath)) {
  console.error('Error: products_catalog.json not found in root directory!');
  process.exit(1);
}

const products = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
console.log(`Loaded ${products.length} products to seed.`);

async function seed() {
  for (const product of products) {
    console.log(`Seeding product: ${product.title} (ID: ${product.id})...`);
    
    // 1. Insert product
    const { error: prodError } = await supabase
      .from('products')
      .upsert({
        id: product.id,
        title: product.title,
        handle: product.handle,
        description: product.description,
        category: product.category,
        price: product.price,
        currency: product.currency,
        images: product.images
      });
      
    if (prodError) {
      console.error(`Error inserting product ${product.title}:`, prodError.message);
      continue;
    }
    
    // 2. Insert variants
    if (product.variants && product.variants.length > 0) {
      for (const variant of product.variants) {
        const { error: varError } = await supabase
          .from('variants')
          .upsert({
            id: variant.id,
            product_id: product.id,
            price: variant.price, // in cents
            name: variant.name,
            public_title: variant.public_title,
            sku: variant.sku,
            stock_qty: 10 // default stock
          });
          
        if (varError) {
          console.error(`Error inserting variant ${variant.name}:`, varError.message);
        }
      }
    }
  }
  
  console.log('Seeding complete!');
}

seed().catch(err => {
  console.error('Fatal seed error:', err);
});
