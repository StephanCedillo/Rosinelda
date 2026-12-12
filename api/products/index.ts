import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireRole } from '../_lib/auth.js';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    if (req.method === 'GET') {
      const includeInactive = req.query.includeInactive === 'true';
      if (includeInactive) {
        await requireRole(req.headers.authorization, ['admin']);
      }
      const categoryIdParam = req.query.categoryId;

      const conditions: string[] = [];
      const args: Array<string | number> = [];

      if (!includeInactive) {
        conditions.push('p.active = 1');
      }

      if (categoryIdParam !== undefined && categoryIdParam !== '') {
        const categoryId = Number(categoryIdParam);
        if (!Number.isInteger(categoryId) || categoryId <= 0) {
          throw new ApiError('categoryId inválido', 400);
        }
        conditions.push('p.category_id = ?');
        args.push(categoryId);
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const result = await db.execute({
        sql: `
          SELECT p.id, p.category_id, p.name, p.description, p.price_cents,
                 p.image_url, p.active, c.name AS category
          FROM products p
          JOIN categories c ON c.id = p.category_id
          ${whereClause}
          ORDER BY c.name, p.name
        `,
        args,
      });

      return res.status(200).json(result.rows);
    }

    if (req.method === 'POST') {
      await requireRole(req.headers.authorization, ['admin']);

      const body = req.body ?? {};
      const categoryId = Number(body.categoryId ?? body.category_id);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const description =
        typeof body.description === 'string' && body.description.trim() !== ''
          ? body.description.trim()
          : null;
      const priceCents = Number(body.priceCents ?? body.price_cents);
      const rawImage = body.imageUrl ?? body.image_url;
      const imageUrl =
        typeof rawImage === 'string' && rawImage.trim() !== ''
          ? rawImage.trim()
          : null;
      const active = body.active === undefined ? 1 : body.active ? 1 : 0;

      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        throw new ApiError('Categoría válida es obligatoria', 400);
      }
      if (!name) {
        throw new ApiError('El nombre del producto es obligatorio', 400);
      }
      if (!Number.isInteger(priceCents) || priceCents < 0) {
        throw new ApiError('El precio en centavos debe ser un entero >= 0', 400);
      }

      const catCheck = await db.execute({
        sql: 'SELECT id FROM categories WHERE id = ?',
        args: [categoryId],
      });
      if (catCheck.rows.length === 0) {
        throw new ApiError('La categoría indicada no existe', 404);
      }

      const insert = await db.execute({
        sql: `
          INSERT INTO products (
            category_id, name, description, price_cents, image_url, active
          )
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        args: [categoryId, name, description, priceCents, imageUrl, active],
      });

      const id = Number(insert.lastInsertRowid);
      const created = await db.execute({
        sql: `
          SELECT p.id, p.category_id, p.name, p.description, p.price_cents,
                 p.image_url, p.active, c.name AS category
          FROM products p
          JOIN categories c ON c.id = p.category_id
          WHERE p.id = ?
        `,
        args: [id],
      });

      return res.status(201).json(created.rows[0]);
    }

    return res.status(405).json({ error: 'Método no permitido' });
  } catch (e) {
    return sendError(res, e);
  }
}