
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { compare } from 'bcryptjs';
import { db } from '../_lib/db';
import { ApiError, sendError } from '../_lib/errors';
import { createToken } from '../_lib/auth';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      throw new ApiError(400, 'Correo y contraseña son obligatorios');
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

    const user = result.rows[0];

    if (
      !user ||
      Number(user.active) !== 1 ||
      !(await compare(password, String(user.password_hash)))
    ) {
      throw new ApiError(401, 'Credenciales incorrectas');
    }

    if (user.role !== 'admin' && user.role !== 'cashier') {
      throw new ApiError(403, 'Rol de usuario no válido');
    }

    const authUser = {
      id: Number(user.id),
      name: String(user.name),
      email: String(user.email),
      role: user.role as 'admin' | 'cashier',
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
