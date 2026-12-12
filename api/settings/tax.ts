/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import { authorize } from '../_lib/auth.js';
import { db } from '../_lib/db.js';

const TAX_KEY = 'tax_rate_bp';
const DEFAULT_TAX_RATE_BP = 1500; // 15.00%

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

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (req.method === 'GET') {
      const result = await db.execute({
        sql: 'SELECT value FROM settings WHERE key = ? LIMIT 1',
        args: [TAX_KEY],
      });

      const raw = result.rows[0]?.value;
      const taxRateBp = raw !== undefined ? Number(raw) : DEFAULT_TAX_RATE_BP;
      const validBp = Number.isInteger(taxRateBp) && taxRateBp >= 0 && taxRateBp <= 10000
        ? taxRateBp
        : DEFAULT_TAX_RATE_BP;

      sendJson(res, 200, {
        taxRateBp: validBp,
        ivaRate: validBp / 100, // Ej: 1500 bp -> 15 (%)
      });
      return;
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const adminUser = await authorize(req, res, ['admin']);
      if (!adminUser) return;

      const body = await readJsonBody(req);

      let nextBp: number;
      if (body.taxRateBp !== undefined) {
        nextBp = Math.round(Number(body.taxRateBp));
      } else if (body.ivaRate !== undefined || body.rate !== undefined) {
        const pct = Number(body.ivaRate ?? body.rate);
        nextBp = Math.round(pct * 100);
      } else {
        sendJson(res, 400, { error: 'Debes enviar taxRateBp (ej. 1500) o ivaRate (ej. 15).' });
        return;
      }

      if (!Number.isInteger(nextBp) || nextBp < 0 || nextBp > 10000) {
        sendJson(res, 400, {
          error: 'El IVA debe estar entre 0% (0 bp) y 100% (10000 bp).',
        });
        return;
      }

      await db.execute({
        sql: `
          INSERT INTO settings (key, value)
          VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value
        `,
        args: [TAX_KEY, String(nextBp)],
      });

      sendJson(res, 200, {
        taxRateBp: nextBp,
        ivaRate: nextBp / 100,
        message: 'IVA actualizado correctamente',
      });
      return;
    }

    res.setHeader('Allow', 'GET, PUT, PATCH');
    sendJson(res, 405, { error: 'Método no permitido' });
  } catch (err) {
    if (err instanceof Error && err.message === 'INVALID_JSON') {
      sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición' });
      return;
    }
    console.error('Error en /api/settings/tax:', err);
    sendJson(res, 500, { error: 'Error interno al procesar la configuración de IVA' });
  }
}