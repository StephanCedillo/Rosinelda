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

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === 'GET') {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const onlyActive =
        url.searchParams.get('active') === '1' || url.searchParams.get('active') === 'true';

      // El sitio público solo ve promociones activas; el listado completo es del admin.
      if (!onlyActive) {
        const adminUser = await authorize(req, res, ['admin']);
        if (!adminUser) return;
      }

      const result = await db.execute({
        sql: `
          SELECT *
          FROM promotions
          ${onlyActive ? 'WHERE active = 1' : ''}
          ORDER BY id DESC
        `,
        args: [],
      });

      const promotions = result.rows.map((r) => {
        const rawCents = r.discount_cents ?? r.discountCents ?? 0;
        const rawBp = r.discount_bp ?? r.discountBp ?? 0;
        const parsedCents = Number(rawCents);
        const parsedBp = Number(rawBp);

        return {
          id: Number(r.id),
          name: String(r.name ?? r.title ?? ''),
          description:
            r.description !== null && r.description !== undefined ? String(r.description) : '',
          discountCents: Number.isFinite(parsedCents) ? Math.max(0, Math.round(parsedCents)) : 0,
          discountBp: Number.isFinite(parsedBp)
            ? Math.max(0, Math.min(10000, Math.round(parsedBp)))
            : 0,
          active: Number(r.active ?? r.is_active ?? 1),
          startsAt:
            (r.starts_at ?? r.startsAt) !== null && (r.starts_at ?? r.startsAt) !== undefined
              ? String(r.starts_at ?? r.startsAt)
              : null,
          endsAt:
            (r.ends_at ?? r.endsAt) !== null && (r.ends_at ?? r.endsAt) !== undefined
              ? String(r.ends_at ?? r.endsAt)
              : null,
          createdAt:
            (r.created_at ?? r.createdAt) !== null && (r.created_at ?? r.createdAt) !== undefined
              ? String(r.created_at ?? r.createdAt)
              : null,
        };
      });

      sendJson(res, 200, { promotions });
      return;
    } catch (err: any) {
      console.error('Error en GET /api/promotions:', err);
      sendJson(res, 500, {
        error: 'Error al listar promociones.',
        detail: err?.message ?? String(err),
      });
      return;
    }
  }

  if (req.method === 'POST') {
    const adminUser = await authorize(req, res, ['admin']);
    if (!adminUser) return;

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

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';

    const rawCents = body.discountCents ?? body.discount_cents ?? 0;
    const rawBp = body.discountBp ?? body.discount_bp ?? 0;

    const numCents = Number(rawCents);
    const numBp = Number(rawBp);

    const discountCents =
      rawCents !== '' && rawCents !== null && Number.isFinite(numCents)
        ? Math.max(0, Math.round(numCents))
        : 0;

    const discountBp =
      rawBp !== '' && rawBp !== null && Number.isFinite(numBp)
        ? Math.max(0, Math.min(10000, Math.round(numBp)))
        : 0;

    const active = body.active === undefined ? 1 : Number(Boolean(body.active));
    const startsAt =
      typeof (body.startsAt ?? body.starts_at) === 'string' &&
      String(body.startsAt ?? body.starts_at).trim()
        ? String(body.startsAt ?? body.starts_at).trim()
        : null;
    const endsAt =
      typeof (body.endsAt ?? body.ends_at) === 'string' &&
      String(body.endsAt ?? body.ends_at).trim()
        ? String(body.endsAt ?? body.ends_at).trim()
        : null;

    if (!name) {
      sendJson(res, 400, { error: 'El nombre de la promoción es obligatorio.' });
      return;
    }

    if (discountCents <= 0 && discountBp <= 0) {
      sendJson(res, 400, {
        error:
          'Define un descuento mayor a 0 en centavos (discountCents) o en basis points (discountBp).',
      });
      return;
    }

    try {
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

      if (availableCols.has('type') && candidateValues['type'] === undefined) {
        candidateValues['type'] = discountBp > 0 ? 'percent' : 'fixed';
      }
      if (availableCols.has('discount_type') && candidateValues['discount_type'] === undefined) {
        candidateValues['discount_type'] = discountBp > 0 ? 'percent' : 'fixed';
      }

      const insertCols: string[] = [];
      const insertArgs: Array<string | number | null> = [];

      for (const [col, val] of Object.entries(candidateValues)) {
        if (availableCols.has(col) && val !== undefined) {
          insertCols.push(col);
          insertArgs.push(val);
        }
      }

      if (insertCols.length === 0) {
        sendJson(res, 500, {
          error: 'No se encontraron columnas compatibles en la tabla promotions.',
        });
        return;
      }

      const placeholders = insertCols.map(() => '?').join(', ');
      const insertRes = await db.execute({
        sql: `INSERT INTO promotions (${insertCols.join(', ')}) VALUES (${placeholders})`,
        args: insertArgs,
      });

      const id = Number(insertRes.lastInsertRowid ?? 0);

      sendJson(res, 201, {
        promotion: {
          id,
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
      console.error('Error en POST /api/promotions:', err);
      sendJson(res, 500, {
        error: 'Error al crear la promoción.',
        detail: err?.message ?? String(err),
      });
      return;
    }
  }

  res.setHeader('Allow', 'GET, POST');
  sendJson(res, 405, { error: 'Método no permitido.' });
}