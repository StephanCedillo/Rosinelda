/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import { db } from '../_lib/db.js';

export type PaymentMethod = 'cash' | 'card' | 'transfer';

interface RecipeRequirement {
  supplyId: number;
  supplyName: string;
  unit: string;
  stock: number;
  requiredTotal: number;
}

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

async function authorizeCardPayment(input: {
  amountCents: number;
  cardToken?: string;
  simulateCardDecline?: boolean;
}): Promise<{ approved: boolean; reference?: string; reason?: string }> {
  if (input.simulateCardDecline || input.cardToken === 'tok_declined') {
    return {
      approved: false,
      reason: 'Tarjeta rechazada por el emisor',
    };
  }

  if (input.amountCents <= 0) {
    return {
      approved: false,
      reason: 'Monto de cobro inválido',
    };
  }

  return {
    approved: true,
    reference: `AUTH-${Date.now().toString(36).toUpperCase()}`,
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Método no permitido. Usa POST.' });
    return;
  }

  let body: Record<string, unknown>;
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

  const userId = Number(body.userId);
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const paymentMethod = (body.paymentMethod ?? 'cash') as PaymentMethod;
  const discountCents = body.discountCents !== undefined ? Math.round(Number(body.discountCents)) : 0;
  const receivedCents = body.receivedCents !== undefined ? Math.round(Number(body.receivedCents)) : null;
  const paymentReference = typeof body.reference === 'string' && body.reference.trim()
    ? body.reference.trim()
    : null;
  const customerName =
    typeof body.customerName === 'string' && body.customerName.trim()
      ? body.customerName.trim()
      : 'Consumidor final';
  const customerDoc =
    typeof body.customerDoc === 'string' && body.customerDoc.trim()
      ? body.customerDoc.trim()
      : null;
  const cardToken = typeof body.cardToken === 'string' ? body.cardToken : undefined;
  const simulateCardDecline = Boolean(body.simulateCardDecline);

  if (!Number.isInteger(userId) || userId <= 0) {
    sendJson(res, 400, { error: 'userId válido es requerido.' });
    return;
  }

  if (rawItems.length === 0) {
    sendJson(res, 400, { error: 'La venta debe incluir al menos un producto.' });
    return;
  }

  if (!['cash', 'card', 'transfer'].includes(paymentMethod)) {
    sendJson(res, 400, { error: 'Método de pago inválido (cash, card, transfer).' });
    return;
  }

  if (!Number.isInteger(discountCents) || discountCents < 0) {
    sendJson(res, 400, { error: 'discountCents debe ser un entero >= 0.' });
    return;
  }

  const quantityByProduct = new Map<number, number>();
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') {
      sendJson(res, 400, { error: 'Ítem de venta inválido.' });
      return;
    }
    const item = raw as { productId?: unknown; quantity?: unknown };
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);

    if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
      sendJson(res, 400, {
        error: 'Cada ítem debe tener productId y quantity enteros mayores que 0.',
      });
      return;
    }

    quantityByProduct.set(productId, (quantityByProduct.get(productId) ?? 0) + quantity);
  }

  const tx = await db.transaction('write');

  try {
    // 1. Verificar usuario activo
    const userRes = await tx.execute({
      sql: 'SELECT id, active FROM users WHERE id = ? LIMIT 1',
      args: [userId],
    });
    const user = userRes.rows[0];
    if (!user || Number(user.active) !== 1) {
      await tx.rollback();
      sendJson(res, 403, { error: 'Usuario inválido o inactivo.' });
      return;
    }

    // 2. Obtener tasa de IVA configurada en basis points (tax_rate_bp)
    const taxRes = await tx.execute({
      sql: "SELECT value FROM settings WHERE key = 'tax_rate_bp' LIMIT 1",
      args: [],
    });
    const rawBp = taxRes.rows[0]?.value;
    const taxRateBp =
      rawBp !== undefined && Number.isInteger(Number(rawBp)) ? Number(rawBp) : 1500;

    // 3. Validar productos activos y calcular subtotal
    let subtotalCents = 0;
    const lineItems: Array<{
      productId: number;
      productName: string;
      unitPriceCents: number;
      quantity: number;
      lineTotalCents: number;
    }> = [];

    for (const [productId, quantity] of quantityByProduct.entries()) {
      const prodRes = await tx.execute({
        sql: 'SELECT id, name, price_cents, active FROM products WHERE id = ? LIMIT 1',
        args: [productId],
      });
      const prod = prodRes.rows[0];

      if (!prod) {
        await tx.rollback();
        sendJson(res, 404, { error: `Producto #${productId} no encontrado.` });
        return;
      }

      if (Number(prod.active) !== 1) {
        await tx.rollback();
        sendJson(res, 409, { error: `El producto "${String(prod.name)}" está inactivo.` });
        return;
      }

      const unitPriceCents = Number(prod.price_cents);
      const lineTotalCents = unitPriceCents * quantity;
      subtotalCents += lineTotalCents;

      lineItems.push({
        productId: Number(prod.id),
        productName: String(prod.name),
        unitPriceCents,
        quantity,
        lineTotalCents,
      });
    }

    if (discountCents > subtotalCents) {
      await tx.rollback();
      sendJson(res, 400, { error: 'El descuento no puede superar el subtotal.' });
      return;
    }

    // 4. Calcular insumos requeridos según recipes y validar stock en supplies
    const requirementsMap = new Map<number, RecipeRequirement>();

    for (const line of lineItems) {
      const recipeRes = await tx.execute({
        sql: `
          SELECT
            r.supply_id,
            r.quantity AS qty_per_unit,
            s.name AS supply_name,
            s.unit,
            s.stock,
            s.active
          FROM recipes r
          INNER JOIN supplies s ON s.id = r.supply_id
          WHERE r.product_id = ?
        `,
        args: [line.productId],
      });

      for (const row of recipeRes.rows) {
        if (Number(row.active) !== 1) {
          await tx.rollback();
          sendJson(res, 409, {
            error: `El insumo "${String(row.supply_name)}" está inactivo.`,
          });
          return;
        }

        const supplyId = Number(row.supply_id);
        const needed = Number(row.qty_per_unit) * line.quantity;
        const existing = requirementsMap.get(supplyId);

        if (existing) {
          existing.requiredTotal += needed;
        } else {
          requirementsMap.set(supplyId, {
            supplyId,
            supplyName: String(row.supply_name),
            unit: String(row.unit),
            stock: Number(row.stock),
            requiredTotal: needed,
          });
        }
      }
    }

    const insufficientSupplies: Array<{
      supplyId: number;
      supplyName: string;
      available: number;
      required: number;
      unit: string;
    }> = [];

    for (const reqItem of requirementsMap.values()) {
      if (reqItem.stock < reqItem.requiredTotal) {
        insufficientSupplies.push({
          supplyId: reqItem.supplyId,
          supplyName: reqItem.supplyName,
          available: reqItem.stock,
          required: reqItem.requiredTotal,
          unit: reqItem.unit,
        });
      }
    }

    if (insufficientSupplies.length > 0) {
      await tx.rollback();
      sendJson(res, 409, {
        error: 'Stock insuficiente para completar la venta.',
        code: 'INSUFFICIENT_STOCK',
        insufficientSupplies,
      });
      return;
    }

    // 5. Calcular base imponible, IVA (basis points) y total
    const taxableCents = subtotalCents - discountCents;
    const taxCents = Math.round((taxableCents * taxRateBp) / 10000);
    const totalCents = taxableCents + taxCents;

    // 6. Validar pago según método
    let finalReceivedCents: number | null = null;
    let changeCents: number | null = null;
    let finalReference: string | null = paymentReference;

    if (paymentMethod === 'cash') {
      const cashIn = receivedCents ?? totalCents;
      if (!Number.isInteger(cashIn) || cashIn < totalCents) {
        await tx.rollback();
        sendJson(res, 400, {
          error: 'El efectivo recibido es menor al total de la venta.',
          totalCents,
          receivedCents: cashIn,
        });
        return;
      }
      finalReceivedCents = cashIn;
      changeCents = cashIn - totalCents;
    } else if (paymentMethod === 'card') {
      const cardAuth = await authorizeCardPayment({
        amountCents: totalCents,
        cardToken,
        simulateCardDecline,
      });

      if (!cardAuth.approved) {
        await tx.rollback();
        sendJson(res, 402, {
          error: cardAuth.reason ?? 'Tarjeta rechazada',
          code: 'CARD_DECLINED',
        });
        return;
      }
      finalReference = cardAuth.reference ?? finalReference;
    }

    // 7. Descontar stock de insumos de forma atómica
    for (const reqItem of requirementsMap.values()) {
      const stockUpdate = await tx.execute({
        sql: `
          UPDATE supplies
          SET stock = stock - ?
          WHERE id = ? AND stock >= ?
        `,
        args: [reqItem.requiredTotal, reqItem.supplyId, reqItem.requiredTotal],
      });

      if ((stockUpdate.rowsAffected ?? 0) === 0) {
        await tx.rollback();
        sendJson(res, 409, {
          error: `Stock insuficiente o actualizado concurrentemente en "${reqItem.supplyName}".`,
          code: 'INSUFFICIENT_STOCK',
        });
        return;
      }
    }

    // 8. Insertar venta (sales) en estado 'paid'
    const saleInsert = await tx.execute({
      sql: `
        INSERT INTO sales (
          user_id,
          subtotal_cents,
          discount_cents,
          tax_rate_bp,
          tax_cents,
          total_cents,
          status
        )
        VALUES (?, ?, ?, ?, ?, ?, 'paid')
      `,
      args: [userId, subtotalCents, discountCents, taxRateBp, taxCents, totalCents],
    });
    const saleId = Number(saleInsert.lastInsertRowid);

    // 9. Insertar ítems de venta (sale_items)
    for (const line of lineItems) {
      await tx.execute({
        sql: `
          INSERT INTO sale_items (
            sale_id,
            product_id,
            product_name,
            unit_price_cents,
            quantity,
            line_total_cents
          )
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        args: [
          saleId,
          line.productId,
          line.productName,
          line.unitPriceCents,
          line.quantity,
          line.lineTotalCents,
        ],
      });
    }

    // 10. Registrar movimientos de inventario (stock_movements)
    for (const reqItem of requirementsMap.values()) {
      await tx.execute({
        sql: `
          INSERT INTO stock_movements (supply_id, type, quantity, sale_id, user_id, note)
          VALUES (?, 'sale', ?, ?, ?, ?)
        `,
        args: [
          reqItem.supplyId,
          -reqItem.requiredTotal,
          saleId,
          userId,
          `Venta #${saleId}`,
        ],
      });
    }

    // 11. Registrar pago aprobado (payments)
    const paymentInsert = await tx.execute({
      sql: `
        INSERT INTO payments (
          sale_id,
          method,
          status,
          amount_cents,
          received_cents,
          change_cents,
          reference
        )
        VALUES (?, ?, 'approved', ?, ?, ?, ?)
      `,
      args: [
        saleId,
        paymentMethod,
        totalCents,
        finalReceivedCents,
        changeCents,
        finalReference,
      ],
    });
    const paymentId = Number(paymentInsert.lastInsertRowid);

    // 12. Generar número correlativo de factura (invoices.number) e insertar factura
    const nextInvoiceRes = await tx.execute({
      sql: 'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM invoices',
      args: [],
    });
    const invoiceNumber = Number(nextInvoiceRes.rows[0]?.next_number ?? 1);

    const invoiceInsert = await tx.execute({
      sql: `
        INSERT INTO invoices (
          number,
          sale_id,
          customer_name,
          customer_doc,
          payment_method,
          status
        )
        VALUES (?, ?, ?, ?, ?, 'issued')
      `,
      args: [
        invoiceNumber,
        saleId,
        customerName,
        customerDoc,
        paymentMethod,
      ],
    });
    const invoiceId = Number(invoiceInsert.lastInsertRowid);

    await tx.commit();

    sendJson(res, 201, {
      saleId,
      paymentId,
      invoiceId,
      invoiceNumber,
      subtotalCents,
      discountCents,
      taxRateBp,
      taxCents,
      totalCents,
      receivedCents: finalReceivedCents,
      changeCents,
      paymentMethod,
      reference: finalReference,
    });
  } catch (err) {
    try {
      if (!tx.closed) {
        await tx.rollback();
      }
    } catch {
      // Ignorar fallo secundario en rollback
    }
    console.error('Error en transacción /api/sales:', err);
    sendJson(res, 500, {
      error: 'Error interno al registrar la venta. Transacción revertida.',
    });
  }
}