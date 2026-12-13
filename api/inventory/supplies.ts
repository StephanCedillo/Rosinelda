import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireRole } from '../_lib/auth.js';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';

const ALLOWED_UNITS = ['g', 'ml', 'unidad'] as const;
type SupplyUnit = (typeof ALLOWED_UNITS)[number];

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  try {
    if (req.method === 'GET') {
      await requireRole(req.headers.authorization, ['admin', 'cashier']);

      const includeInactive = req.query.includeInactive === 'true';
      const lowStockOnly = req.query.lowStock === 'true';

      const conditions: string[] = [];
      if (!includeInactive) {
        conditions.push('active = 1');
      }
      if (lowStockOnly) {
        conditions.push('stock <= min_stock');
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const result = await db.execute({
        sql: `
          SELECT id, name, unit, stock, min_stock, active
          FROM supplies
          ${whereClause}
          ORDER BY name ASC
        `,
      });

      return res.status(200).json({ supplies: result.rows });
    }

    if (req.method === 'POST') {
      await requireRole(req.headers.authorization, ['admin']);

      const body = req.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const unit = typeof body.unit === 'string' ? body.unit.trim() : '';
      const stock = body.stock === undefined ? 0 : Number(body.stock);
      const rawMin = body.min_stock !== undefined ? body.min_stock : body.minStock;
      const minStock = rawMin === undefined ? 0 : Number(rawMin);

      if (!name) {
        throw new ApiError('El nombre del insumo es obligatorio', 400);
      }
      if (!ALLOWED_UNITS.includes(unit as SupplyUnit)) {
        throw new ApiError('Unidad inválida (usa g, ml o unidad)', 400);
      }
      if (!Number.isInteger(stock) || stock < 0) {
        throw new ApiError('El stock inicial debe ser un entero >= 0', 400);
      }
      if (!Number.isInteger(minStock) || minStock < 0) {
        throw new ApiError('El stock mínimo debe ser un entero >= 0', 400);
      }

      const existing = await db.execute({
        sql: 'SELECT id FROM supplies WHERE LOWER(name) = LOWER(?)',
        args: [name],
      });
      if (existing.rows.length > 0) {
        throw new ApiError('Ya existe un insumo con ese nombre', 409);
      }

      const insert = await db.execute({
        sql: `
          INSERT INTO supplies (name, unit, stock, min_stock, active)
          VALUES (?, ?, ?, ?, 1)
        `,
        args: [name, unit, stock, minStock],
      });

      const id = Number(insert.lastInsertRowid);
      return res.status(201).json({
        supply: {
          id,
          name,
          unit,
          stock,
          min_stock: minStock,
          active: 1,
        },
      });
    }

    if (req.method === 'PATCH' || req.method === 'PUT') {
      await requireRole(req.headers.authorization, ['admin']);

      const body = req.body ?? {};
      const id = Number(body.id ?? req.query.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new ApiError('ID de insumo inválido', 400);
      }

      const currentRes = await db.execute({
        sql: 'SELECT id, name, unit, stock, min_stock, active FROM supplies WHERE id = ?',
        args: [id],
      });
      if (currentRes.rows.length === 0) {
        throw new ApiError('Insumo no encontrado', 404);
      }
      const current = currentRes.rows[0];

      const nextName =
        body.name !== undefined ? String(body.name).trim() : String(current.name);
      const nextUnit =
        body.unit !== undefined ? String(body.unit).trim() : String(current.unit);
      const rawMin = body.min_stock !== undefined ? body.min_stock : body.minStock;
      const nextMinStock =
        rawMin !== undefined ? Number(rawMin) : Number(current.min_stock ?? 0);
      const nextActive =
        body.active !== undefined ? (body.active ? 1 : 0) : Number(current.active ?? 1);

      if (!nextName) {
        throw new ApiError('El nombre del insumo es obligatorio', 400);
      }
      if (!ALLOWED_UNITS.includes(nextUnit as SupplyUnit)) {
        throw new ApiError('Unidad inválida (usa g, ml o unidad)', 400);
      }
      if (!Number.isInteger(nextMinStock) || nextMinStock < 0) {
        throw new ApiError('El stock mínimo debe ser un entero >= 0', 400);
      }

      const duplicate = await db.execute({
        sql: 'SELECT id FROM supplies WHERE LOWER(name) = LOWER(?) AND id != ?',
        args: [nextName, id],
      });
      if (duplicate.rows.length > 0) {
        throw new ApiError('Ya existe otro insumo con ese nombre', 409);
      }

      await db.execute({
        sql: `
          UPDATE supplies
          SET name = ?, unit = ?, min_stock = ?, active = ?
          WHERE id = ?
        `,
        args: [nextName, nextUnit, nextMinStock, nextActive, id],
      });

      return res.status(200).json({
        supply: {
          id,
          name: nextName,
          unit: nextUnit,
          stock: Number(current.stock ?? 0),
          min_stock: nextMinStock,
          active: nextActive,
        },
      });
    }

    return res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    return sendError(res, error);
  }
}