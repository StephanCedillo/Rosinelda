
import { put } from '@vercel/blob';
import { config } from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';

config({ path: path.resolve(process.cwd(), '.env.local'), override: true });

async function uploadSingle() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error('Falta BLOB_READ_WRITE_TOKEN en .env.local');

  const localPath = path.resolve(process.cwd(), 'scripts/seed-images/02-copa-tropical.jpg');
  const buffer = await fs.readFile(localPath);

  const blobPath = 'rosinelda/products/02-copa-tropical.jpg';

  const blob = await put(blobPath, buffer, {
    access: 'public',
    contentType: 'image/jpeg',
    token,
    allowOverwrite: true,
  });

  console.log('URL lista:', blob.url);
}

uploadSingle().catch((err) => {
  console.error(err);
  process.exit(1);
});
