import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const catalogPath = path.join(process.cwd(), 'products_catalog.json');

function readCatalog(): any[] {
  try {
    if (fs.existsSync(catalogPath)) {
      return JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    }
  } catch (err) {
    console.error('Error reading catalog:', err);
  }
  return [];
}

function writeCatalog(data: any[]) {
  try {
    fs.writeFileSync(catalogPath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing catalog:', err);
  }
}

export async function GET() {
  const catalog = readCatalog();
  return NextResponse.json(catalog);
}

export async function POST(req: Request) {
  try {
    const product = await req.json();
    const catalog = readCatalog();
    
    // Check if editing or adding
    const existingIndex = catalog.findIndex(p => p.id === product.id);
    if (existingIndex > -1) {
      // Edit
      catalog[existingIndex] = { ...catalog[existingIndex], ...product };
    } else {
      // Add
      catalog.unshift(product);
    }
    
    writeCatalog(catalog);
    return NextResponse.json({ success: true, product });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const idStr = searchParams.get('id');
    if (!idStr) {
      return NextResponse.json({ success: false, message: 'Missing ID' }, { status: 400 });
    }
    
    const id = parseInt(idStr);
    let catalog = readCatalog();
    catalog = catalog.filter(p => p.id !== id);
    
    writeCatalog(catalog);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
