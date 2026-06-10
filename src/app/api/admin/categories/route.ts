import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const categoriesPath = path.join(process.cwd(), 'categories_catalog.json');

function readCategories(): any[] {
  try {
    if (fs.existsSync(categoriesPath)) {
      return JSON.parse(fs.readFileSync(categoriesPath, 'utf8'));
    }
  } catch (err) {
    console.error('Error reading categories catalog:', err);
  }
  return [];
}

function writeCategories(data: any[]) {
  try {
    fs.writeFileSync(categoriesPath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing categories catalog:', err);
  }
}

export async function GET() {
  const categories = readCategories();
  return NextResponse.json(categories);
}

export async function POST(req: Request) {
  try {
    const category = await req.json();
    const categories = readCategories();
    
    // Check if editing or adding
    const existingIndex = categories.findIndex(c => c.id === category.id);
    if (existingIndex > -1) {
      // Edit
      categories[existingIndex] = { ...categories[existingIndex], ...category };
    } else {
      // Add
      categories.unshift(category);
    }
    
    writeCategories(categories);
    return NextResponse.json({ success: true, category });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, message: 'Missing Category ID' }, { status: 400 });
    }
    
    let categories = readCategories();
    categories = categories.filter(c => c.id !== id && c.id.toString() !== id.toString());
    
    writeCategories(categories);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
