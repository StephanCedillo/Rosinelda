/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import { authorize } from '../_lib/auth.js';
import { db } from '../_lib/db.js';

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const authUser = await authorize(req, res, ['admin', 'cashier']);
  if (!authUser) return;

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Método no permitido. Usa GET.' });
    return;
  }

  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const statusParam = url.searchParams.get('status')?.trim();
    const searchParam = url.searchParams.get('search')?.trim().toLowerCase() ?? '';
    const limitRaw = Number(url.searchParams.get('limit') ?? '50');
    const offsetRaw = Number(url.searchParams.get('offset') ?? '0');

    const limit = Number.isInteger(limitRaw) && limitRaw > 0 && limitRaw <= 200 ? limitRaw : 50;
    const offset = Number.isInteger(offsetRaw) && offsetRaw >= 0 ? offsetRaw : 0;

    const whereClauses: string[] = [];
    const args: Array<string | number> = [];

    if (statusParam && ['issued', 'voided'].includes(statusParam)) {
      whereClauses.push('i.status = ?');
      args.push(statusParam);
    }

    if (searchParam) {
      whereClauses.push(
        '(LOWER(i.customer_name) LIKE ? OR LOWER(COALESCE(i.customer_doc, \'\')) LIKE ? OR CAST(i.number AS TEXT) LIKE ?)',
      );
      args.push(`%${searchParam}%`, `%${searchParam}%`, `%${searchParam}%`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const countRes = await db.execute({
      sql: `
        SELECT COUNT(*) AS total
        FROM invoices i
        INNER JOIN sales s ON s.id = i.sale_id
        ${whereSql}
      `,
      args,
    });
    const total = Number(countRes.rows[0]?.total ?? 0);

    const listRes = await db.execute({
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
        ${whereSql}
        ORDER BY i.number DESC
        LIMIT ? OFFSET ?
      `,
      args: [...args, limit, offset],
    });

    const invoices = listRes.rows.map((r) => ({
      id: Number(r.id),
      number: Number(r.number),
      saleId: Number(r.sale_id),
      customerName: String(r.customer_name),
      customerDoc: r.customer_doc !== null && r.customer_doc !== undefined ? String(r.customer_doc) : null,
      paymentMethod: String(r.payment_method),
      status: String(r.status),
      voidReason: r.void_reason !== null && r.void_reason !== undefined ? String(r.void_reason) : null,
      voidedAt: r.voided_at !== null && r.voided_at !== undefined ? String(r.voided_at) : null,
      createdAt: String(r.created_at),
      subtotalCents: Number(r.subtotal_cents),
      discountCents: Number(r.discount_cents),
      taxRateBp: Number(r.tax_rate_bp),
      taxCents: Number(r.tax_cents),
      totalCents: Number(r.total_cents),
      saleStatus: String(r.sale_status),
      cashierName: r.cashier_name !== null && r.cashier_name !== undefined ? String(r.cashier_name) : null,
    }));

    sendJson(res, 200, {
      invoices,
      total,
      limit,
      offset,
    });
  } catch (err) {
    console.error('Error en GET /api/invoices:', err);
    sendJson(res, 500, { error: 'Error al obtener el listado de facturas.' });
  }
}