import { put } from '@vercel/blob';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import formidable from 'formidable';
import fs from 'node:fs/promises';
import { requireRole } from '../_lib/auth.js';
import { ApiError, sendError } from '../_lib/errors.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function parseMultipart(req: VercelRequest): Promise<{
  filepath: string;
  mimetype: string;
  size: number;
  originalFilename: string;
}> {
  return new Promise((resolve, reject) => {
    const form = formidable({ maxFileSize: MAX_BYTES });

    form.parse(req, (err, _fields, files) => {
      if (err) {
        reject(new ApiError('Archivo inválido o supera los 5 MB', 400));
        return;
      }

      const rawFile = Array.isArray(files.file) ? files.file[0] : files.file;
      if (!rawFile) {
        reject(new ApiError('Debes enviar un archivo en el campo "file"', 400));
        return;
      }

      const mimetype = rawFile.mimetype ?? '';
      if (!ALLOWED_MIME[mimetype]) {
        reject(
          new ApiError('Formato no permitido (usa JPG, PNG, WEBP o GIF)', 400),
        );
        return;
      }

      resolve({
        filepath: rawFile.filepath,
        mimetype,
        size: rawFile.size,
        originalFilename: rawFile.originalFilename ?? 'image',
      });
    });
  });
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Método no permitido' });
    }

    await requireRole(req.headers.authorization, ['admin']);

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new ApiError('BLOB_READ_WRITE_TOKEN no está configurado', 500);
    }

    const file = await parseMultipart(req);
    const buffer = await fs.readFile(file.filepath);
    const ext = ALLOWED_MIME[file.mimetype];
    const safeBase = file.originalFilename
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const pathname = `rosinelda/${Date.now()}-${safeBase || 'img'}.${ext}`;

    const blob = await put(pathname, buffer, {
      access: 'public',
      contentType: file.mimetype,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });

    return res.status(201).json({
      url: blob.url,
      pathname: blob.pathname,
      size: file.size,
    });
  } catch (error) {
    return sendError(res, error);
  }
}