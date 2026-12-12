/// <reference types="node" />

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { db } from '../_lib/db.js';

export type UserRole = 'admin' | 'cashier';

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = createHash('sha256').update(`${salt}:${password}`).digest('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, originalHash] = stored.split(':');
  if (!salt || !originalHash) return false;
  const derived = createHash('sha256').update(`${salt}:${password}`).digest('hex');
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(originalHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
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

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === 'GET') {
    try {
      const result = await db.execute(`
        SELECT id, name, email, role, active, created_at
        FROM users
        ORDER BY id ASC
      `);

      const users = result.rows.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        email: String(r.email),
        role: String(r.role) as UserRole,
        active: Number(r.active ?? 1),
        createdAt: r.created_at ? String(r.created_at) : null,
      }));

      sendJson(res, 200, { users });
      return;
    } catch (err) {
      console.error('Error en GET /api/users:', err);
      sendJson(res, 500, { error: 'Error al listar usuarios.' });
      return;
    }
  }

  if (req.method === 'POST') {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      if (err instanceof Error && err.message === 'INVALID_JSON') {
        sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición.' });
        return;
      }
      sendJson(res, 500, { error: 'Error leyendo la petición.' });
      return;
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = (body.role === 'admin' ? 'admin' : 'cashier') as UserRole;
    const active = body.active === undefined ? 1 : Number(Boolean(body.active));

    if (!name || !email) {
      sendJson(res, 400, { error: 'Nombre y correo son obligatorios.' });
      return;
    }

    if (password.length < 4) {
      sendJson(res, 400, { error: 'La contraseña debe tener al menos 4 caracteres.' });
      return;
    }

    try {
      const existing = await db.execute({
        sql: 'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
        args: [email],
      });

      if (existing.rows.length > 0) {
        sendJson(res, 409, { error: 'Ya existe un usuario registrado con ese correo.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const insertRes = await db.execute({
        sql: `
          INSERT INTO users (name, email, password_hash, role, active)
          VALUES (?, ?, ?, ?, ?)
        `,
        args: [name, email, passwordHash, role, active],
      });

      const id = Number(insertRes.lastInsertRowid ?? 0);

      sendJson(res, 201, {
        user: {
          id,
          name,
          email,
          role,
          active,
        },
      });
      return;
    } catch (err) {
      console.error('Error en POST /api/users:', err);
      sendJson(res, 500, { error: 'Error al crear el usuario.' });
      return;
    }
  }

  res.setHeader('Allow', 'GET, POST');
  sendJson(res, 405, { error: 'Método no permitido.' });
}