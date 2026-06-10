import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';

interface RouteParams {
  params: Promise<{
    path: string[];
  }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { path: pathSegments } = await params;
    const relativePath = pathSegments.join('/');
    const basePublicDir = path.join(process.cwd(), 'public/cdn');
    const filePath = path.join(basePublicDir, relativePath);
    
    // 1. Try exact file first
    if (fs.existsSync(filePath) && fs.lstatSync(filePath).isFile()) {
      return serveFile(filePath);
    }
    
    // 2. Try fuzzy matching for HTTrack hashed filenames
    const dirName = path.dirname(filePath);
    const fileName = path.basename(filePath);
    
    if (fs.existsSync(dirName) && fs.lstatSync(dirName).isDirectory()) {
      const ext = path.extname(fileName);
      const baseName = path.basename(fileName, ext);
      
      const files = fs.readdirSync(dirName);
      const match = files.find(file => {
        // Match base name prefix and extension (e.g. overflow-list244b.css matches overflow-list.css)
        return file.toLowerCase().startsWith(baseName.toLowerCase()) && file.toLowerCase().endsWith(ext.toLowerCase());
      });
      
      if (match) {
        const matchedPath = path.join(dirName, match);
        return serveFile(matchedPath);
      }
    }
    
    return new Response('Asset not found', { status: 404 });
  } catch (err: any) {
    return new Response(`Error: ${err.message}`, { status: 500 });
  }
}

function serveFile(filePath: string): Response {
  const ext = path.extname(filePath).toLowerCase();
  let contentType = 'application/octet-stream';
  
  if (ext === '.css') contentType = 'text/css';
  else if (ext === '.js' || ext === '.mjs') contentType = 'application/javascript';
  else if (ext === '.png') contentType = 'image/png';
  else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
  else if (ext === '.gif') contentType = 'image/gif';
  else if (ext === '.svg') contentType = 'image/svg+xml';
  else if (ext === '.woff2') contentType = 'font/woff2';
  else if (ext === '.woff') contentType = 'font/woff';
  
  const content = fs.readFileSync(filePath);
  return new Response(content, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable'
    }
  });
}
