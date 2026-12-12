import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireRole } from '../_lib/auth.js';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  try {
    if (req.method === 'GET') {
      const result = await db.execute(
        'SELECT id, name FROM categories ORDER BY name ASC',
      );
      return res.status(200).json({ categories: result.rows });
    }

    if (req.method === 'POST') {
      await requireRole(req.headers.authorization, ['admin']);

      const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      if (!rawName) {
        throw new ApiError('El nombre de la categoría es obligatorio', 400);
      }

      const existing = await db.execute({
        sql: 'SELECT id, name FROM categories WHERE LOWER(name) = LOWER(?)',
        args: [rawName],
      });

      if (existing.rows.length > 0) {
        throw new ApiError('Ya existe una categoría con ese nombre', 409);
      }

      const insert = await db.execute({
        sql: 'INSERT INTO categories (name) VALUES (?)',
        args: [rawName],
      });

      const id = Number(insert.lastInsertRowid);
      return res.status(201).json({
        category: { id, name: rawName },
      });
    }

    return res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    return sendError(res, error);
  }
}