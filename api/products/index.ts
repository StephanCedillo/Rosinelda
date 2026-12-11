// api/products/index.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db } from '../_lib/db';
import { sendError } from '../_lib/errors';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Método no permitido' });
    }

    const result = await db.execute(`
      SELECT p.id, p.name, p.description, p.price_cents, p.image_url, p.active,
             c.name AS category
      FROM products p
      JOIN categories c ON c.id = p.category_id
      WHERE p.active = 1
      ORDER BY c.name, p.name
    `);

    return res.status(200).json(result.rows);
  } catch (e) {
    return sendError(res, e);
  }
}