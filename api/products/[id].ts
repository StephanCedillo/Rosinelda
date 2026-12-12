import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireRole } from '../_lib/auth.js';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';

const SELECT_PRODUCT = `
  SELECT p.id, p.category_id, p.name, p.description, p.price_cents,
         p.image_url, p.active, c.name AS category
  FROM products p
  JOIN categories c ON c.id = p.category_id
  WHERE p.id = ?
`;

function parseId(raw: unknown): number {
  const id = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError('ID de producto inválido', 400);
  }
  return id;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const id = parseId(req.query.id);

    if (req.method === 'GET') {
      const found = await db.execute({ sql: SELECT_PRODUCT, args: [id] });
      const row = found.rows[0];
      if (!row) throw new ApiError('Producto no encontrado', 404);

      // Un producto inactivo solo lo ve el administrador.
      if (Number(row.active) !== 1) {
        await requireRole(req.headers.authorization, ['admin']);
      }
      return res.status(200).json(row);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      await requireRole(req.headers.authorization, ['admin']);

      const existing = await db.execute({
        sql: 'SELECT id FROM products WHERE id = ?',
        args: [id],
      });
      if (existing.rows.length === 0) throw new ApiError('Producto no encontrado', 404);

      const body = req.body ?? {};
      const sets: string[] = [];
      const args: Array<string | number | null> = [];

      const rawCategory = body.categoryId ?? body.category_id;
      if (rawCategory !== undefined) {
        const categoryId = Number(rawCategory);
        if (!Number.isInteger(categoryId) || categoryId <= 0) {
          throw new ApiError('Categoría inválida', 400);
        }
        const cat = await db.execute({
          sql: 'SELECT id FROM categories WHERE id = ?',
          args: [categoryId],
        });
        if (cat.rows.length === 0) throw new ApiError('La categoría indicada no existe', 404);
        sets.push('category_id = ?');
        args.push(categoryId);
      }

      if (body.name !== undefined) {
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (!name) throw new ApiError('El nombre del producto es obligatorio', 400);
        sets.push('name = ?');
        args.push(name);
      }

      if (body.description !== undefined) {
        const description =
          typeof body.description === 'string' && body.description.trim() !== ''
            ? body.description.trim()
            : null;
        sets.push('description = ?');
        args.push(description);
      }

      const rawPrice = body.priceCents ?? body.price_cents;
      if (rawPrice !== undefined) {
        const priceCents = Number(rawPrice);
        if (!Number.isInteger(priceCents) || priceCents < 0) {
          throw new ApiError('El precio en centavos debe ser un entero >= 0', 400);
        }
        sets.push('price_cents = ?');
        args.push(priceCents);
      }

      if (body.imageUrl !== undefined || body.image_url !== undefined) {
        const rawImage = body.imageUrl ?? body.image_url;
        const imageUrl =
          typeof rawImage === 'string' && rawImage.trim() !== '' ? rawImage.trim() : null;
        sets.push('image_url = ?');
        args.push(imageUrl);
      }

      if (body.active !== undefined) {
        sets.push('active = ?');
        args.push(body.active ? 1 : 0);
      }

      if (sets.length === 0) throw new ApiError('No hay campos para actualizar', 400);

      sets.push("updated_at = datetime('now')");
      await db.execute({
        sql: `UPDATE products SET ${sets.join(', ')} WHERE id = ?`,
        args: [...args, id],
      });

      const updated = await db.execute({ sql: SELECT_PRODUCT, args: [id] });
      return res.status(200).json(updated.rows[0]);
    }

    if (req.method === 'DELETE') {
      await requireRole(req.headers.authorization, ['admin']);

      // Baja lógica: el producto puede estar en ventas y facturas históricas.
      const result = await db.execute({
        sql: "UPDATE products SET active = 0, updated_at = datetime('now') WHERE id = ?",
        args: [id],
      });
      if ((result.rowsAffected ?? 0) === 0) throw new ApiError('Producto no encontrado', 404);
      return res.status(204).end();
    }

    res.setHeader('Allow', 'GET, PUT, PATCH, DELETE');
    return res.status(405).json({ error: 'Método no permitido' });
  } catch (e) {
    return sendError(res, e);
  }
}
