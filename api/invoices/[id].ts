/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import { authorize } from '../_lib/auth.js';
import { db } from '../_lib/db.js';

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk.toString();
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function extractInvoiceId(req: IncomingMessage): number {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const queryId = url.searchParams.get('id');
  if (queryId && /^\d+$/.test(queryId)) {
    return Number(queryId);
  }

  // Soporta /api/invoices/12 o /api/invoices/12/void
  const parts = url.pathname.split('/').filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (/^\d+$/.test(parts[i])) {
      return Number(parts[i]);
    }
  }
  return NaN;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const authUser = await authorize(req, res, ['admin', 'cashier']);
  if (!authUser) return;

  const invoiceId = extractInvoiceId(req);
  if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
    sendJson(res, 400, { error: 'ID de factura inválido.' });
    return;
  }

  if (req.method === 'GET') {
    try {
      const invRes = await db.execute({
        sql: `
          SELECT
            i.id,
            i.number,
            i.sale_id,
            i.customer_name,
            i.customer_doc,
            i.payment_method,
            i.status,
            i.void_reason,
            i.voided_at,
            i.created_at,
            s.user_id,
            s.subtotal_cents,
            s.discount_cents,
            s.tax_rate_bp,
            s.tax_cents,
            s.total_cents,
            s.status AS sale_status,
            u.name AS cashier_name
          FROM invoices i
          INNER JOIN sales s ON s.id = i.sale_id
          LEFT JOIN users u ON u.id = s.user_id
          WHERE i.id = ?
          LIMIT 1
        `,
        args: [invoiceId],
      });

      const inv = invRes.rows[0];
      if (!inv) {
        sendJson(res, 404, { error: `Factura #${invoiceId} no encontrada.` });
        return;
      }

      const saleId = Number(inv.sale_id);

      const [itemsRes, paymentsRes] = await Promise.all([
        db.execute({
          sql: `
            SELECT id, product_id, product_name, unit_price_cents, quantity, line_total_cents
            FROM sale_items
            WHERE sale_id = ?
            ORDER BY id ASC
          `,
          args: [saleId],
        }),
        db.execute({
          sql: `
            SELECT id, method, status, amount_cents, received_cents, change_cents, reference, created_at
            FROM payments
            WHERE sale_id = ?
            ORDER BY id ASC
          `,
          args: [saleId],
        }),
      ]);

      sendJson(res, 200, {
        invoice: {
          id: Number(inv.id),
          number: Number(inv.number),
          saleId,
          customerName: String(inv.customer_name),
          customerDoc: inv.customer_doc !== null && inv.customer_doc !== undefined ? String(inv.customer_doc) : null,
          paymentMethod: String(inv.payment_method),
          status: String(inv.status),
          voidReason: inv.void_reason !== null && inv.void_reason !== undefined ? String(inv.void_reason) : null,
          voidedAt: inv.voided_at !== null && inv.voided_at !== undefined ? String(inv.voided_at) : null,
          createdAt: String(inv.created_at),
          subtotalCents: Number(inv.subtotal_cents),
          discountCents: Number(inv.discount_cents),
          taxRateBp: Number(inv.tax_rate_bp),
          taxCents: Number(inv.tax_cents),
          totalCents: Number(inv.total_cents),
          saleStatus: String(inv.sale_status),
          cashierName: inv.cashier_name !== null && inv.cashier_name !== undefined ? String(inv.cashier_name) : null,
        },
        items: itemsRes.rows.map((row) => ({
          id: Number(row.id),
          productId: Number(row.product_id),
          productName: String(row.product_name),
          unitPriceCents: Number(row.unit_price_cents),
          quantity: Number(row.quantity),
          lineTotalCents: Number(row.line_total_cents),
        })),
        payments: paymentsRes.rows.map((p) => ({
          id: Number(p.id),
          method: String(p.method),
          status: String(p.status),
          amountCents: Number(p.amount_cents),
          receivedCents: p.received_cents !== null && p.received_cents !== undefined ? Number(p.received_cents) : null,
          changeCents: p.change_cents !== null && p.change_cents !== undefined ? Number(p.change_cents) : null,
          reference: p.reference !== null && p.reference !== undefined ? String(p.reference) : null,
          createdAt: String(p.created_at),
        })),
      });
      return;
    } catch (err) {
      console.error('Error en GET /api/invoices/[id]:', err);
      sendJson(res, 500, { error: 'Error al consultar el detalle de la factura.' });
      return;
    }
  }

  if (req.method === 'POST' || req.method === 'PATCH' || req.method === 'DELETE') {
    // Anular facturas es una acción exclusiva del administrador (el cajero solo vende y consulta).
    if (authUser.role !== 'admin') {
      sendJson(res, 403, { error: 'Solo el administrador puede anular facturas.' });
      return;
    }

    let body: Record<string, unknown> = {};
    if (req.method !== 'DELETE') {
      try {
        body = await readJsonBody(req);
      } catch (err) {
        if (err instanceof Error && err.message === 'INVALID_JSON') {
          sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición' });
          return;
        }
        sendJson(res, 500, { error: 'Error leyendo la petición' });
        return;
      }
    }

    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim()
        : typeof body.voidReason === 'string' && body.voidReason.trim()
          ? body.voidReason.trim()
          : '';

    if (reason.length < 3) {
      sendJson(res, 400, { error: 'Debes indicar el motivo de la anulación.' });
      return;
    }

    // El responsable sale del token, no del body.
    const actorUserId = authUser.id;

    const tx = await db.transaction('write');

    try {
      const invRes = await tx.execute({
        sql: `
          SELECT i.id, i.number, i.sale_id, i.status, s.user_id, s.status AS sale_status
          FROM invoices i
          INNER JOIN sales s ON s.id = i.sale_id
          WHERE i.id = ?
          LIMIT 1
        `,
        args: [invoiceId],
      });

      const inv = invRes.rows[0];
      if (!inv) {
        await tx.rollback();
        sendJson(res, 404, { error: `Factura #${invoiceId} no encontrada.` });
        return;
      }

      if (String(inv.status) === 'voided' || String(inv.sale_status) === 'voided') {
        await tx.rollback();
        sendJson(res, 409, {
          error: `La factura #${Number(inv.number)} ya se encuentra anulada.`,
          code: 'ALREADY_VOIDED',
        });
        return;
      }

      const saleId = Number(inv.sale_id);
      const movementUserId = actorUserId ?? Number(inv.user_id);

      // Devolver EXACTAMENTE lo que se descontó: se suman los movimientos 'sale' de esta venta
      // (no la receta actual, que pudo cambiar después de vender).
      const returnRes = await tx.execute({
        sql: `
          SELECT
            sm.supply_id,
            s.name AS supply_name,
            -SUM(sm.quantity) AS return_qty
          FROM stock_movements sm
          INNER JOIN supplies s ON s.id = sm.supply_id
          WHERE sm.sale_id = ? AND sm.type = 'sale'
          GROUP BY sm.supply_id, s.name
        `,
        args: [saleId],
      });

      const returnedSupplies: Array<{ supplyId: number; supplyName: string; returnedQuantity: number }> = [];

      for (const row of returnRes.rows) {
        const supplyId = Number(row.supply_id);
        const supplyName = String(row.supply_name);
        const returnQty = Number(row.return_qty);

        if (returnQty > 0) {
          await tx.execute({
            sql: 'UPDATE supplies SET stock = stock + ? WHERE id = ?',
            args: [returnQty, supplyId],
          });

          await tx.execute({
            sql: `
              INSERT INTO stock_movements (supply_id, type, quantity, sale_id, user_id, note)
              VALUES (?, 'void_return', ?, ?, ?, ?)
            `,
            args: [
              supplyId,
              returnQty,
              saleId,
              movementUserId,
              `Devolución por anulación factura #${Number(inv.number)} (${reason})`,
            ],
          });

          returnedSupplies.push({
            supplyId,
            supplyName,
            returnedQuantity: returnQty,
          });
        }
      }

      const voidUpdate = await tx.execute({
        sql: `
          UPDATE invoices
          SET status = 'voided',
              void_reason = ?,
              voided_at = datetime('now')
          WHERE id = ? AND status != 'voided'
        `,
        args: [reason, invoiceId],
      });

      if ((voidUpdate.rowsAffected ?? 0) === 0) {
        await tx.rollback();
        sendJson(res, 409, { error: 'La factura ya se encuentra anulada.', code: 'ALREADY_VOIDED' });
        return;
      }

      await tx.execute({
        sql: `
          UPDATE sales
          SET status = 'voided'
          WHERE id = ?
        `,
        args: [saleId],
      });

      await tx.commit();

      sendJson(res, 200, {
        invoiceId,
        invoiceNumber: Number(inv.number),
        saleId,
        status: 'voided',
        voidReason: reason,
        returnedSupplies,
      });
    } catch (err) {
      try {
        if (!tx.closed) {
          await tx.rollback();
        }
      } catch {
        // Ignorar fallo secundario en rollback
      }
      console.error('Error en anulación de factura /api/invoices/[id]:', err);
      sendJson(res, 500, {
        error: 'Error al anular la factura. La transacción fue revertida.',
      });
    }
    return;
  }

  res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
  sendJson(res, 405, { error: 'Método no permitido' });
}