import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';
import { requireRole } from '../_lib/auth.js';

const MAX_NAME = 100;
const MAX_EMAIL = 150;
const MAX_MESSAGE = 1000;
// Freno anti-spam: máximo de mensajes aceptados en la ventana indicada (global, sin guardar IPs).
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MIN = 10;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    // Público: el formulario del sitio promocional no requiere sesión.
    if (req.method === 'POST') {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = typeof body['name'] === 'string' ? body['name'].trim() : '';
      const email = typeof body['email'] === 'string' ? body['email'].trim() : '';
      const message = typeof body['message'] === 'string' ? body['message'].trim() : '';

      if (!name || !message) {
        throw new ApiError('El nombre y el mensaje son obligatorios.', 400);
      }
      if (name.length > MAX_NAME) {
        throw new ApiError(`El nombre no puede superar ${MAX_NAME} caracteres.`, 400);
      }
      if (email && (email.length > MAX_EMAIL || !EMAIL_RE.test(email))) {
        throw new ApiError('El correo no es válido.', 400);
      }
      if (message.length > MAX_MESSAGE) {
        throw new ApiError(`El mensaje no puede superar ${MAX_MESSAGE} caracteres.`, 400);
      }

      const recent = await db.execute({
        sql: `
          SELECT COUNT(*) AS total
          FROM contact_messages
          WHERE created_at >= datetime('now', ?)
        `,
        args: [`-${RATE_LIMIT_WINDOW_MIN} minutes`],
      });
      if (Number(recent.rows[0]?.total ?? 0) >= RATE_LIMIT_MAX) {
        throw new ApiError('Hay demasiados mensajes en este momento. Inténtalo más tarde.', 429);
      }

      const result = await db.execute({
        sql: 'INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)',
        args: [name, email || null, message],
      });

      return res.status(201).json({ id: Number(result.lastInsertRowid), ok: true });
    }

    // Solo el administrador puede leer los mensajes recibidos.
    if (req.method === 'GET') {
      await requireRole(req.headers.authorization, ['admin']);

      const result = await db.execute(
        `SELECT id, name, email, message, created_at
         FROM contact_messages
         ORDER BY id DESC
         LIMIT 200`,
      );

      return res.status(200).json({
        data: result.rows.map((r) => ({
          id: Number(r['id']),
          name: String(r['name']),
          email: r['email'] !== null ? String(r['email']) : null,
          message: String(r['message']),
          createdAt: String(r['created_at']),
        })),
      });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    return sendError(res, error);
  }
}
