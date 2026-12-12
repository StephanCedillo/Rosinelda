/// <reference types="node" />

import 'node:process';
import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Readable } from 'node:stream';

if (existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
} else if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function main() {
  const assertModule = await import('node:assert/strict');
  const assert: typeof import('node:assert/strict') = (await import('node:assert/strict')).default;
  const { Readable: NodeReadable } = await import('node:stream');
  const { db } = await import('../api/_lib/db.js');
  const { default: handler } = await import('../api/sales/index.js');

  function invokeHandler(method: string, body: unknown): Promise<{ status: number; data: any }> {
    return new Promise((resolve, reject) => {
      const payload = JSON.stringify(body);
      const req = NodeReadable.from([Buffer.from(payload)]) as unknown as Readable & IncomingMessage;
      req.method = method;
      req.headers = {
        'content-type': 'application/json',
        'content-length': String(Buffer.byteLength(payload)),
      };

      let statusCode = 200;
      const chunks: Buffer[] = [];
      const headers: Record<string, string | string[]> = {};

      const res = {
        setHeader(name: string, value: string | string[]) {
          headers[name.toLowerCase()] = value;
        },
        getHeader(name: string) {
          return headers[name.toLowerCase()];
        },
        set statusCode(code: number) {
          statusCode = code;
        },
        get statusCode() {
          return statusCode;
        },
        write(chunk: any) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          return true;
        },
        end(chunk?: any) {
          if (chunk !== undefined) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }
          const raw = Buffer.concat(chunks).toString('utf8');
          let parsed: any = raw;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {
            // Mantener raw si no es JSON
          }
          resolve({ status: statusCode, data: parsed });
        },
      } as unknown as ServerResponse;

      Promise.resolve(handler(req, res)).catch(reject);
    });
  }

  async function getCounts() {
    const [sales, saleItems, payments, invoices, movements, supplies] = await Promise.all([
      db.execute('SELECT COUNT(*) AS c FROM sales'),
      db.execute('SELECT COUNT(*) AS c FROM sale_items'),
      db.execute('SELECT COUNT(*) AS c FROM payments'),
      db.execute('SELECT COUNT(*) AS c FROM invoices'),
      db.execute('SELECT COUNT(*) AS c FROM stock_movements'),
      db.execute('SELECT id, name, stock FROM supplies ORDER BY id'),
    ]);

    return {
      sales: Number(sales.rows[0].c),
      saleItems: Number(saleItems.rows[0].c),
      payments: Number(payments.rows[0].c),
      invoices: Number(invoices.rows[0].c),
      movements: Number(movements.rows[0].c),
      supplies: supplies.rows.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        stock: Number(r.stock),
      })),
    };
  }

  async function getValidIds() {
    const userRes = await db.execute('SELECT id FROM users WHERE active = 1 ORDER BY id LIMIT 1');
    const prodRes = await db.execute('SELECT id, name FROM products WHERE active = 1 ORDER BY id LIMIT 1');

    if (!userRes.rows[0] || !prodRes.rows[0]) {
      throw new Error('Necesitas al menos 1 usuario activo y 1 producto activo en la DB (corre seed.ts).');
    }

    return {
      userId: Number(userRes.rows[0].id),
      productId: Number(prodRes.rows[0].id),
      productName: String(prodRes.rows[0].name),
    };
  }

  console.log('Verificando datos base...');
  const { userId, productId, productName } = await getValidIds();
  console.log(`Usando userId=${userId}, productId=${productId} (${productName})\n`);

  const before = await getCounts();
  console.log('Snapshot inicial:', JSON.stringify(before.supplies));

  // 1. Stock insuficiente -> debe responder 409 y hacer rollback total
  const resStock = await invokeHandler('POST', {
    userId,
    items: [{ productId, quantity: 999999 }],
    paymentMethod: 'cash',
    receivedCents: 999999999,
  });
  console.log('\n[1] Stock insuficiente -> status:', resStock.status, resStock.data);
  assert.equal(resStock.status, 409, 'Esperaba 409 por stock insuficiente');

  const afterStock = await getCounts();
  assert.deepEqual(afterStock, before, 'El rollback por stock insuficiente no dejó la DB intacta');
  console.log('OK: Rollback de stock insuficiente verificado (0 cambios en DB).');

  // 2. Tarjeta rechazada -> debe responder 402 y hacer rollback total (sin descontar stock)
  const resCard = await invokeHandler('POST', {
    userId,
    items: [{ productId, quantity: 1 }],
    paymentMethod: 'card',
    simulateCardDecline: true,
  });
  console.log('\n[2] Tarjeta rechazada -> status:', resCard.status, resCard.data);
  assert.equal(resCard.status, 402, 'Esperaba 402 por tarjeta rechazada');

  const afterCard = await getCounts();
  assert.deepEqual(afterCard, before, 'El rollback por tarjeta rechazada no dejó la DB intacta');
  console.log('OK: Rollback de tarjeta rechazada verificado (stock y tablas intactos).');

  // 3. Venta exitosa en efectivo -> 201 y crea venta, ítems, pago, factura y movimientos
  const resOk = await invokeHandler('POST', {
    userId,
    items: [{ productId, quantity: 1 }],
    paymentMethod: 'cash',
    receivedCents: 100000,
    customerName: 'Prueba POS',
    customerDoc: '0102030405',
  });
  console.log('\n[3] Venta exitosa -> status:', resOk.status, resOk.data);
  assert.equal(resOk.status, 201, 'Esperaba 201 en venta exitosa');

  const afterOk = await getCounts();
  assert.equal(afterOk.sales, before.sales + 1, 'Debía incrementarse sales en 1');
  assert.equal(afterOk.saleItems, before.saleItems + 1, 'Debía incrementarse sale_items en 1');
  assert.equal(afterOk.payments, before.payments + 1, 'Debía incrementarse payments en 1');
  assert.equal(afterOk.invoices, before.invoices + 1, 'Debía incrementarse invoices en 1');
  console.log('Snapshot final de insumos:', JSON.stringify(afterOk.supplies));
  console.log('\nTODAS LAS PRUEBAS PASARON.');
}

main().catch((err) => {
  console.error('\nFALLÓ LA PRUEBA:', err);
  process.exitCode = 1;
});