/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import { db } from '../_lib/db.js';
import { authorize } from '../_lib/auth.js';
import { hashPassword, type UserRole } from './index.js';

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
  const authUser = await authorize(req, res, ['admin']);
  if (!authUser) return;

  const userId = extractId(req);
  if (!Number.isInteger(userId) || userId <= 0) {
    sendJson(res, 400, { error: 'ID de usuario inválido.' });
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
        sql: 'SELECT id, name, email, role, active FROM users WHERE id = ? LIMIT 1',
        args: [userId],
      });

      const current = currentRes.rows[0];
      if (!current) {
        sendJson(res, 404, { error: 'Usuario no encontrado.' });
        return;
      }

      const name =
       typeof body['name'] === 'string'
    ? body['name'].trim()
    : String(current['name'] ?? '');

      const email =
        typeof body.email === 'string' && body.email.trim()
          ? body.email.trim().toLowerCase()
          : String(current.email);

      const role: UserRole =
        body.role === 'admin' || body.role === 'cashier'
          ? body.role
          : (String(current.role) as UserRole);

      const active =
        body.active !== undefined ? Number(Boolean(body.active)) : Number(current.active ?? 1);

      const newPassword = typeof body.password === 'string' ? body.password : '';
      if (newPassword && newPassword.length < 4) {
        sendJson(res, 400, { error: 'La nueva contraseña debe tener al menos 4 caracteres.' });
        return;
      }

      if (newPassword) {
        await db.execute({
          sql: `
            UPDATE users
            SET name = ?, email = ?, role = ?, active = ?, password_hash = ?
            WHERE id = ?
          `,
          args: [name, email, role, active, hashPassword(newPassword), userId],
        });
      } else {
        await db.execute({
          sql: `
            UPDATE users
            SET name = ?, email = ?, role = ?, active = ?
            WHERE id = ?
          `,
          args: [name, email, role, active, userId],
        });
      }

      sendJson(res, 200, {
        user: { id: userId, name, email, role, active },
      });
      return;
    } catch (err) {
      console.error('Error en PUT /api/users/[id]:', err);
      sendJson(res, 500, { error: 'Error al actualizar el usuario.' });
      return;
    }
  }

  if (req.method === 'DELETE') {
    try {
      const exists = await db.execute({
        sql: 'SELECT id FROM users WHERE id = ? LIMIT 1',
        args: [userId],
      });
      if (exists.rows.length === 0) {
        sendJson(res, 404, { error: 'Usuario no encontrado.' });
        return;
      }

      // Desactivamos para preservar trazabilidad en ventas y movimientos de stock
      await db.execute({
        sql: 'UPDATE users SET active = 0 WHERE id = ?',
        args: [userId],
      });

      sendJson(res, 200, { id: userId, active: 0, deactivated: true });
      return;
    } catch (err) {
      console.error('Error en DELETE /api/users/[id]:', err);
      sendJson(res, 500, { error: 'Error al desactivar el usuario.' });
      return;
    }
  }

  res.setHeader('Allow', 'PUT, PATCH, DELETE');
  sendJson(res, 405, { error: 'Método no permitido.' });
}