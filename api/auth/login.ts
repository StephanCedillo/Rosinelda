import type { VercelRequest, VercelResponse } from '@vercel/node';
import { compare } from 'bcryptjs';
import { db } from '../_lib/db.js';
import { ApiError, sendError } from '../_lib/errors.js';
import { createToken } from '../_lib/auth.js';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = body['email'];
    const password = body['password'];

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      throw new ApiError('Correo y contraseña son obligatorios', 400);
    }

    const result = await db.execute({
      sql: `
        SELECT id, name, email, password_hash, role, active
        FROM users
        WHERE email = ?
        LIMIT 1
      `,
      args: [email.trim().toLowerCase()],
    });

    const user = result.rows[0] as Record<string, unknown> | undefined;

    if (
      !user ||
      Number(user['active']) !== 1 ||
      !(await compare(password, String(user['password_hash'])))
    ) {
      throw new ApiError('Credenciales incorrectas', 401);
    }

    const role = user['role'];
    if (role !== 'admin' && role !== 'cashier') {
      throw new ApiError('Rol de usuario no válido', 403);
    }

    const authUser = {
      id: Number(user['id']),
      name: String(user['name']),
      email: String(user['email']),
      role: role as 'admin' | 'cashier',
    };

    const token = await createToken(authUser);

    return res.status(200).json({
      message: 'Inicio de sesión exitoso',
      token,
      user: authUser,
    });
  } catch (error) {
    return sendError(res, error);
  }
}