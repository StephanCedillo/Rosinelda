import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireRole } from '../_lib/auth.js';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  try {
    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Método no permitido' });
    }

    await requireRole(req.headers.authorization, ['admin']);


    const conditions: string[] = [];
    const args: Array<string | number> = [];

    if (req.query.supplyId !== undefined && req.query.supplyId !== '') {
      const supplyId = Number(req.query.supplyId);
      if (!Number.isInteger(supplyId) || supplyId <= 0) {
        throw new ApiError('supplyId inválido', 400);
      }
      conditions.push('m.supply_id = ?');
      args.push(supplyId);
    }

    if (req.query.type !== undefined && req.query.type !== '') {
      const type = String(req.query.type);
      if (!['in', 'sale', 'void_return', 'adjust'].includes(type)) {
        throw new ApiError('Tipo de movimiento inválido', 400);
      }
      conditions.push('m.type = ?');
      args.push(type);
    }

    const limitParam = req.query.limit ? Number(req.query.limit) : 100;
    const limit =
      Number.isInteger(limitParam) && limitParam > 0 && limitParam <= 500
        ? limitParam
        : 100;

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    args.push(limit);

    const result = await db.execute({
      sql: `
        SELECT
          m.id,
          m.supply_id,
          s.name AS supply_name,
          s.unit AS supply_unit,
          m.type,
          m.quantity,
          m.sale_id,
          m.user_id,
          u.name AS user_name,
          m.note,
          m.created_at
        FROM stock_movements m
        INNER JOIN supplies s ON s.id = m.supply_id
        LEFT JOIN users u ON u.id = m.user_id
        ${whereClause}
        ORDER BY m.id DESC
        LIMIT ?
      `,
      args,
    });

    return res.status(200).json({ movements: result.rows });
  } catch (error) {
    return sendError(res, error);
  }
}