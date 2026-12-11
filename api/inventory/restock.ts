import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireRole } from '../_lib/auth';
import { db } from '../_lib/db';
import { ApiError, sendError } from '../_lib/errors';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Método no permitido' });
    }

    const authUser = await requireRole(req.headers.authorization, ['admin']);
  

    const body = req.body ?? {};
    const supplyId = Number(body.supply_id);
    const quantity = Number(body.quantity);
    const note =
      typeof body.note === 'string' && body.note.trim() !== ''
        ? body.note.trim()
        : 'Reposición de inventario';

    if (!Number.isInteger(supplyId) || supplyId <= 0) {
      throw new ApiError('supply_id válido es obligatorio', 400);
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new ApiError('La cantidad a reabastecer debe ser un entero > 0', 400);
    }

    const supplyRes = await db.execute({
      sql: 'SELECT id, name, unit, stock, min_stock, active FROM supplies WHERE id = ?',
      args: [supplyId],
    });
    if (supplyRes.rows.length === 0) {
      throw new ApiError('Insumo no encontrado', 404);
    }

    await db.execute({
      sql: 'UPDATE supplies SET stock = stock + ? WHERE id = ?',
      args: [quantity, supplyId],
    });

    const movementInsert = await db.execute({
      sql: `
        INSERT INTO stock_movements (supply_id, type, quantity, user_id, note)
        VALUES (?, 'in', ?, ?, ?)
      `,
      args: [supplyId, quantity, authUser.id, note],
    });

    const updatedSupply = await db.execute({
      sql: 'SELECT id, name, unit, stock, min_stock, active FROM supplies WHERE id = ?',
      args: [supplyId],
    });

    return res.status(200).json({
      supply: updatedSupply.rows[0],
      movement: {
        id: Number(movementInsert.lastInsertRowid),
        supply_id: supplyId,
        type: 'in',
        quantity,
        user_id: authUser.id,
        note,
      },
    });
  } catch (error) {
    return sendError(res, error);
  }
}