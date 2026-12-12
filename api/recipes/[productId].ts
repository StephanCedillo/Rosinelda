import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireRole } from '../_lib/auth.js';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';

interface RecipeItemInput {
  supply_id: number;
  quantity: number;
}

function parseProductId(rawId: unknown): number {
  const id = Number(Array.isArray(rawId) ? rawId[0] : rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError('productId inválido', 400);
  }
  return id;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  try {
    const productId = parseProductId(req.query.productId);


    const productCheck = await db.execute({
      sql: 'SELECT id, name FROM products WHERE id = ?',
      args: [productId],
    });
    if (productCheck.rows.length === 0) {
      throw new ApiError('Producto no encontrado', 404);
    }

    if (req.method === 'GET') {
      await requireRole(req.headers.authorization, ['admin', 'cashier']);

      const recipeRows = await db.execute({
        sql: `
          SELECT
            r.product_id,
            r.supply_id,
            s.name AS supply_name,
            s.unit AS supply_unit,
            s.stock AS supply_stock,
            r.quantity
          FROM recipes r
          INNER JOIN supplies s ON s.id = r.supply_id
          WHERE r.product_id = ?
          ORDER BY s.name ASC
        `,
        args: [productId],
      });

      return res.status(200).json({
        product_id: productId,
        items: recipeRows.rows,
      });
    }

    if (req.method === 'PUT') {
      await requireRole(req.headers.authorization, ['admin']);

      const rawItems = req.body?.items;
      if (!Array.isArray(rawItems)) {
        throw new ApiError('El campo "items" debe ser un arreglo', 400);
      }

      const normalized: RecipeItemInput[] = [];
      const seenSupplies = new Set<number>();

      for (const item of rawItems) {
        const supplyId = Number(item?.supply_id);
        const quantity = Number(item?.quantity);

        if (!Number.isInteger(supplyId) || supplyId <= 0) {
          throw new ApiError('Cada ítem debe tener un supply_id válido', 400);
        }
        if (!Number.isInteger(quantity) || quantity <= 0) {
          throw new ApiError(
            'Cada cantidad de receta debe ser un entero mayor a 0',
            400,
          );
        }
        if (seenSupplies.has(supplyId)) {
          throw new ApiError(
            `Insumo duplicado en la receta (supply_id: ${supplyId})`,
            400,
          );
        }

        seenSupplies.add(supplyId);
        normalized.push({ supply_id: supplyId, quantity });
      }

      for (const item of normalized) {
        const supplyCheck = await db.execute({
          sql: 'SELECT id FROM supplies WHERE id = ?',
          args: [item.supply_id],
        });
        if (supplyCheck.rows.length === 0) {
          throw new ApiError(
            `El insumo con id ${item.supply_id} no existe`,
            404,
          );
        }
      }

      await db.execute({
        sql: 'DELETE FROM recipes WHERE product_id = ?',
        args: [productId],
      });

      for (const item of normalized) {
        await db.execute({
          sql: `
            INSERT INTO recipes (product_id, supply_id, quantity)
            VALUES (?, ?, ?)
          `,
          args: [productId, item.supply_id, item.quantity],
        });
      }

      const updated = await db.execute({
        sql: `
          SELECT
            r.product_id,
            r.supply_id,
            s.name AS supply_name,
            s.unit AS supply_unit,
            s.stock AS supply_stock,
            r.quantity
          FROM recipes r
          INNER JOIN supplies s ON s.id = r.supply_id
          WHERE r.product_id = ?
          ORDER BY s.name ASC
        `,
        args: [productId],
      });

      return res.status(200).json({
        product_id: productId,
        items: updated.rows,
      });
    }

    return res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    return sendError(res, error);
  }
}