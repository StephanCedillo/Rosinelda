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
  const authUser = await authorize(req, res, ['admin']);
  if (!authUser) return;

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Método no permitido. Usa GET.' });
    return;
  }

  try {
    const [
      todaySalesRes,
      topProductsRes,
      lowStockRes,
      paymentsByMethodRes,
      todayPaymentsByMethodRes,
      hourlySalesRes,
    ] = await Promise.all([
      db.execute(`
        SELECT
          COUNT(*) AS sales_count,
          COALESCE(SUM(total_cents), 0) AS total_cents,
          COALESCE(SUM(subtotal_cents), 0) AS subtotal_cents,
          COALESCE(SUM(tax_cents), 0) AS tax_cents
        FROM sales
        WHERE status = 'paid'
          AND date(created_at, '-5 hours') = date('now', '-5 hours')
      `),
      db.execute(`
        SELECT
          si.product_id,
          si.product_name,
          COALESCE(SUM(si.quantity), 0) AS units_sold,
          COALESCE(SUM(si.line_total_cents), 0) AS revenue_cents
        FROM sale_items si
        INNER JOIN sales s ON s.id = si.sale_id
        WHERE s.status = 'paid'
        GROUP BY si.product_id, si.product_name
        ORDER BY units_sold DESC, revenue_cents DESC
        LIMIT 5
      `),
      db.execute(`
        SELECT
          id,
          name,
          unit,
          stock,
          min_stock
        FROM supplies
        WHERE stock <= min_stock
        ORDER BY (min_stock - stock) DESC, name ASC
      `),
      db.execute(`
        SELECT
          p.method,
          COUNT(p.id) AS tx_count,
          COALESCE(SUM(p.amount_cents), 0) AS total_cents
        FROM payments p
        INNER JOIN sales s ON s.id = p.sale_id
        WHERE s.status = 'paid'
        GROUP BY p.method
        ORDER BY total_cents DESC
      `),
      db.execute(`
        SELECT
          p.method,
          COUNT(p.id) AS tx_count,
          COALESCE(SUM(p.amount_cents), 0) AS total_cents
        FROM payments p
        INNER JOIN sales s ON s.id = p.sale_id
        WHERE s.status = 'paid'
          AND date(s.created_at, '-5 hours') = date('now', '-5 hours')
        GROUP BY p.method
        ORDER BY total_cents DESC
      `),
      db.execute(`
        SELECT
          strftime('%H', created_at, '-5 hours') AS hour,
          COUNT(*) AS sales_count,
          COALESCE(SUM(total_cents), 0) AS total_cents
        FROM sales
        WHERE status = 'paid'
          AND date(created_at, '-5 hours') = date('now', '-5 hours')
        GROUP BY strftime('%H', created_at, '-5 hours')
        ORDER BY hour ASC
      `),
    ]);

    const todayRow = todaySalesRes.rows[0] ?? {};
    const todaySalesCount = Number(todayRow.sales_count ?? 0);
    const todaySalesCents = Number(todayRow.total_cents ?? 0);
    const todaySubtotalCents = Number(todayRow.subtotal_cents ?? 0);
    const todayTaxCents = Number(todayRow.tax_cents ?? 0);
    const todayAverageTicketCents =
      todaySalesCount > 0 ? Math.round(todaySalesCents / todaySalesCount) : 0;

    const topProducts = topProductsRes.rows.map((r) => ({
      productId: Number(r.product_id),
      productName: String(r.product_name),
      unitsSold: Number(r.units_sold),
      revenueCents: Number(r.revenue_cents),
    }));

    const lowStockSupplies = lowStockRes.rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      unit: String(r.unit ?? 'ud'),
      stock: Number(r.stock),
      minStock: Number(r.min_stock ?? 0),
    }));

    const paymentsByMethod = paymentsByMethodRes.rows.map((r) => ({
      method: String(r.method),
      txCount: Number(r.tx_count),
      totalCents: Number(r.total_cents),
    }));

    const todayPaymentsByMethod = todayPaymentsByMethodRes.rows.map((r) => ({
      method: String(r.method),
      txCount: Number(r.tx_count),
      totalCents: Number(r.total_cents),
    }));

    const hourlySales = hourlySalesRes.rows.map((r) => ({
      hour: String(r.hour ?? '00'),
      salesCount: Number(r.sales_count ?? 0),
      totalCents: Number(r.total_cents ?? 0),
    }));

    sendJson(res, 200, {
      today: {
        salesCount: todaySalesCount,
        salesCents: todaySalesCents,
        subtotalCents: todaySubtotalCents,
        taxCents: todayTaxCents,
        averageTicketCents: todayAverageTicketCents,
      },
      topProducts,
      lowStockSupplies,
      paymentsByMethod,
      todayPaymentsByMethod,
      hourlySales,
    });
  } catch (err) {
    console.error('Error en GET /api/dashboard/stats:', err);
    sendJson(res, 500, { error: 'Error al calcular las estadísticas del dashboard.' });
  }
}