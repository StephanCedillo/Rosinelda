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

function extractId(req: IncomingMessage): number {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const qId = url.searchParams.get('id');
  if (qId && /^\d+$/.test(qId)) return Number(qId);
  const parts = url.pathname.split('/').filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (/^\d+$/.test(parts[i])) return Number(parts[i]);
  }
  return NaN;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const adminUser = await authorize(req, res, ['admin']);
  if (!adminUser) return;

  const promoId = extractId(req);
  if (!Number.isInteger(promoId) || promoId <= 0) {
    sendJson(res, 400, { error: 'ID de promoción inválido.' });
    return;
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      if (err instanceof Error && err.message === 'INVALID_JSON') {
        sendJson(res, 400, { error: 'JSON inválido.' });
        return;
      }
      sendJson(res, 500, { error: 'Error leyendo la petición.' });
      return;
    }

    try {
      const currentRes = await db.execute({
        sql: 'SELECT * FROM promotions WHERE id = ? LIMIT 1',
        args: [promoId],
      });

      const current = currentRes.rows[0];
      if (!current) {
        sendJson(res, 404, { error: 'Promoción no encontrada.' });
        return;
      }

      const name =
        typeof body.name === 'string' && body.name.trim()
          ? body.name.trim()
          : String(current.name ?? current.title ?? '');

      const description =
        typeof body.description === 'string'
          ? body.description.trim()
          : String(current.description ?? '');

      const rawCents = body.discountCents ?? body.discount_cents;
      const discountCents =
        rawCents !== undefined
          ? Math.max(0, Math.round(Number(rawCents)))
          : Number(current.discount_cents ?? current.discountCents ?? 0);

      const rawBp = body.discountBp ?? body.discount_bp;
      const discountBp =
        rawBp !== undefined
          ? Math.max(0, Math.min(10000, Math.round(Number(rawBp))))
          : Number(current.discount_bp ?? current.discountBp ?? 0);

      const active =
        body.active !== undefined
          ? Number(Boolean(body.active))
          : Number(current.active ?? current.is_active ?? 1);

      const startsAt =
        body.startsAt !== undefined || body.starts_at !== undefined
          ? String(body.startsAt ?? body.starts_at ?? '').trim() || null
          : (current.starts_at ?? current.startsAt)
            ? String(current.starts_at ?? current.startsAt)
            : null;

      const endsAt =
        body.endsAt !== undefined || body.ends_at !== undefined
          ? String(body.endsAt ?? body.ends_at ?? '').trim() || null
          : (current.ends_at ?? current.endsAt)
            ? String(current.ends_at ?? current.endsAt)
            : null;

      const colsRes = await db.execute('PRAGMA table_info(promotions)');
      const availableCols = new Set(colsRes.rows.map((r) => String(r.name)));

      const candidateValues: Record<string, string | number | null> = {
        name,
        title: name,
        description,
        discount_cents: discountCents,
        discountCents,
        discount_bp: discountBp,
        discountBp,
        active,
        is_active: active,
        starts_at: startsAt,
        startsAt,
        ends_at: endsAt,
        endsAt,
      };

      const setClauses: string[] = [];
      const setArgs: Array<string | number | null> = [];

      for (const [col, val] of Object.entries(candidateValues)) {
        if (availableCols.has(col) && val !== undefined) {
          setClauses.push(`${col} = ?`);
          setArgs.push(val);
        }
      }

      if (setClauses.length === 0) {
        sendJson(res, 500, {
          error: 'No se encontraron columnas compatibles para actualizar en promotions.',
        });
        return;
      }

      setArgs.push(promoId);
      await db.execute({
        sql: `UPDATE promotions SET ${setClauses.join(', ')} WHERE id = ?`,
        args: setArgs,
      });

      sendJson(res, 200, {
        promotion: {
          id: promoId,
          name,
          description,
          discountCents,
          discountBp,
          active,
          startsAt,
          endsAt,
        },
      });
      return;
    } catch (err: any) {
      console.error('Error en PUT /api/promotions/[id]:', err);
      sendJson(res, 500, {
        error: 'Error al actualizar la promoción.',
        detail: err?.message ?? String(err),
      });
      return;
    }
  }

  if (req.method === 'DELETE') {
    try {
      const exists = await db.execute({
        sql: 'SELECT id FROM promotions WHERE id = ? LIMIT 1',
        args: [promoId],
      });
      if (exists.rows.length === 0) {
        sendJson(res, 404, { error: 'Promoción no encontrada.' });
        return;
      }

      await db.execute({
        sql: 'DELETE FROM promotions WHERE id = ?',
        args: [promoId],
      });

      sendJson(res, 200, { id: promoId, deleted: true });
      return;
    } catch (err: any) {
      console.error('Error en DELETE /api/promotions/[id]:', err);
      sendJson(res, 500, {
        error: 'Error al eliminar la promoción.',
        detail: err?.message ?? String(err),
      });
      return;
    }
  }

  res.setHeader('Allow', 'PUT, PATCH, DELETE');
  sendJson(res, 405, { error: 'Método no permitido.' });
}