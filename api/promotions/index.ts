/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http';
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
      const onlyActive = url.searchParams.get('active') === '1' || url.searchParams.get('active') === 'true';

      const result = await db.execute({
        sql: `
          SELECT
            id,
            name,
            description,
            discount_cents,
            discount_bp,
            active,
            starts_at,
            ends_at,
            created_at
          FROM promotions
          ${onlyActive ? 'WHERE active = 1' : ''}
          ORDER BY id DESC
        `,
        args: [],
      });

      const promotions = result.rows.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        description: r.description !== null && r.description !== undefined ? String(r.description) : '',
        discountCents: Number(r.discount_cents ?? 0),
        discountBp: Number(r.discount_bp ?? 0),
        active: Number(r.active ?? 1),
        startsAt: r.starts_at !== null && r.starts_at !== undefined ? String(r.starts_at) : null,
        endsAt: r.ends_at !== null && r.ends_at !== undefined ? String(r.ends_at) : null,
        createdAt: r.created_at ? String(r.created_at) : null,
      }));

      sendJson(res, 200, { promotions });
      return;
    } catch (err) {
      console.error('Error en GET /api/promotions:', err);
      sendJson(res, 500, { error: 'Error al listar promociones.' });
      return;
    }
  }

  if (req.method === 'POST') {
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
    const discountCents = Math.max(0, Math.round(Number(body.discountCents ?? body.discount_cents ?? 0)));
    const discountBp = Math.max(
      0,
      Math.min(10000, Math.round(Number(body.discountBp ?? body.discount_bp ?? 0))),
    );
    const active = body.active === undefined ? 1 : Number(Boolean(body.active));
    const startsAt =
      typeof (body.startsAt ?? body.starts_at) === 'string' && String(body.startsAt ?? body.starts_at).trim()
        ? String(body.startsAt ?? body.starts_at).trim()
        : null;
    const endsAt =
      typeof (body.endsAt ?? body.ends_at) === 'string' && String(body.endsAt ?? body.ends_at).trim()
        ? String(body.endsAt ?? body.ends_at).trim()
        : null;

    if (!name) {
      sendJson(res, 400, { error: 'El nombre de la promoción es obligatorio.' });
      return;
    }

    if (discountCents <= 0 && discountBp <= 0) {
      sendJson(res, 400, {
        error: 'Define un descuento mayor a 0 en centavos (discountCents) o en basis points (discountBp).',
      });
      return;
    }

    try {
      const insertRes = await db.execute({
        sql: `
          INSERT INTO promotions (name, description, discount_cents, discount_bp, active, starts_at, ends_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        args: [name, description, discountCents, discountBp, active, startsAt, endsAt],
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
    } catch (err) {
      console.error('Error en POST /api/promotions:', err);
      sendJson(res, 500, { error: 'Error al crear la promoción.' });
      return;
    }
  }

  res.setHeader('Allow', 'GET, POST');
  sendJson(res, 405, { error: 'Método no permitido.' });
}