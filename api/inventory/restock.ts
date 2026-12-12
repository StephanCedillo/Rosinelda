import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireRole } from '../_lib/auth.js';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';

type DbMovementType = 'in' | 'adjust';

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
    const supplyId = Number(body.supply_id ?? body.supplyId);
    const rawQty = Number(body.quantity);
    const quantity = Math.abs(rawQty);

    const rawType = String(body.type ?? '').toLowerCase();
    const rawMode = String(body.mode ?? '').toLowerCase();
    const delta = Number(body.delta);

    const isRemove =
      rawType === 'out' ||
      rawType === 'remove' ||
      rawType === 'waste' ||
      rawType === 'adjust' ||
      rawMode === 'remove' ||
      rawMode === 'out' ||
      (Number.isFinite(delta) && delta < 0) ||
      (Number.isFinite(rawQty) && rawQty < 0);

    const dbType: DbMovementType = isRemove ? 'adjust' : 'in';
    const movementQuantity = isRemove ? -quantity : quantity;

    const note =
      typeof body.note === 'string' && body.note.trim() !== ''
        ? body.note.trim()
        : isRemove
          ? 'Salida / merma de inventario'
          : 'Reposición de inventario';

    if (!Number.isInteger(supplyId) || supplyId <= 0) {
      throw new ApiError('supply_id válido es obligatorio', 400);
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new ApiError('La cantidad debe ser un entero > 0', 400);
    }

    const supplyRes = await db.execute({
      sql: 'SELECT id, name, unit, stock, min_stock, active FROM supplies WHERE id = ?',
      args: [supplyId],
    });

    if (supplyRes.rows.length === 0) {
      throw new ApiError('Insumo no encontrado', 404);
    }

    const currentSupply = supplyRes.rows[0];
    const currentStock = Number(currentSupply.stock ?? 0);

    if (isRemove && quantity > currentStock) {
      throw new ApiError(
        `Stock insuficiente para "${String(currentSupply.name)}": disponible ${currentStock}, solicitado ${quantity}`,
        400,
      );
    }

    if (isRemove) {
      await db.execute({
        sql: 'UPDATE supplies SET stock = stock - ? WHERE id = ? AND stock >= ?',
        args: [quantity, supplyId, quantity],
      });
    } else {
      await db.execute({
        sql: 'UPDATE supplies SET stock = stock + ? WHERE id = ?',
        args: [quantity, supplyId],
      });
    }

    const movementInsert = await db.execute({
      sql: `
        INSERT INTO stock_movements (supply_id, type, quantity, user_id, note)
        VALUES (?, ?, ?, ?, ?)
      `,
      args: [supplyId, dbType, movementQuantity, authUser.id, note],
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
        type: dbType,
        quantity: movementQuantity,
        user_id: authUser.id,
        note,
      },
    });
  } catch (error) {
    return sendError(res, error);
  }
}