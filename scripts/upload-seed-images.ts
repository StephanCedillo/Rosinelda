import { put } from '@vercel/blob';
import { config } from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';

config({ path: path.resolve(process.cwd(), '.env.local') });


const envPath = path.resolve(process.cwd(), '.env.local');
const loaded = config({ path: envPath, override: true });

console.log('Env path:', envPath);
console.log('Dotenv error:', loaded.error?.message ?? 'ninguno');
console.log(
  'Claves BLOB en process.env:',
  Object.keys(process.env).filter((k) => k.includes('BLOB')),
);
const IMAGES_DIR = path.resolve(process.cwd(), 'scripts/seed-images');
const OUTPUT_JSON = path.resolve(process.cwd(), 'scripts/blob-images.json');

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

async function uploadAll() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    throw new Error('Falta BLOB_READ_WRITE_TOKEN en el entorno (.env.local)');
  }

  let files: string[];
  try {
    files = await fs.readdir(IMAGES_DIR);
  } catch {
    throw new Error(
      `No existe la carpeta ${IMAGES_DIR}. Créala y coloca ahí las fotos antes de subir.`,
    );
  }

  const uploaded: Record<string, string> = {};

  for (const file of files.sort()) {
    const ext = path.extname(file).toLowerCase();
    const contentType = MIME_BY_EXT[ext];
    if (!contentType) continue; // ignora .DS_Store, .gitkeep, etc.

    const fullPath = path.join(IMAGES_DIR, file);
    const buffer = await fs.readFile(fullPath);
    const blobPath = `rosinelda/products/${file}`;

    const blob = await put(blobPath, buffer, {
      access: 'public',
      contentType,
      token,
    });

    uploaded[file] = blob.url;
    console.log(`Subida OK: ${file} -> ${blob.url}`);
  }

  await fs.writeFile(OUTPUT_JSON, JSON.stringify(uploaded, null, 2), 'utf8');
  console.log(`\nURLs guardadas en ${OUTPUT_JSON}`);
}

uploadAll().catch((err) => {
  console.error('Error subiendo imágenes a Vercel Blob:', err);
  process.exit(1);
});