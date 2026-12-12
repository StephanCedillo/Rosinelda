
import type { IncomingMessage, ServerResponse } from 'node:http';
import { SignJWT, jwtVerify } from 'jose';
import { ApiError } from './errors.js';

export type UserRole = 'admin' | 'cashier';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET no está configurado');
  }

  return new TextEncoder().encode(secret);
}

export async function createToken(user: AuthUser): Promise<string> {
  return new SignJWT({
    name: user.name,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_EXPIRES_IN || '8h')
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<AuthUser> {
  const { payload } = await jwtVerify(token, getJwtSecret());

  if (
    !payload.sub ||
    typeof payload.name !== 'string' ||
    typeof payload.email !== 'string' ||
    (payload.role !== 'admin' && payload.role !== 'cashier')
  ) {
    throw new Error('Token inválido');
  }

  return {
    id: Number(payload.sub),
    name: payload.name,
    email: payload.email,
    role: payload.role,
  };
}

export async function getAuthenticatedUser(
  authorization?: string,
): Promise<AuthUser> {
  if (!authorization?.startsWith('Bearer ')) {
    throw new Error('No autorizado');
  }

  const token = authorization.slice(7);

  return verifyToken(token);
}

export async function requireRole(
  authorization: string | undefined,
  allowedRoles: UserRole[],
): Promise<AuthUser> {
  const user = await getAuthenticatedUser(authorization);

  if (!allowedRoles.includes(user.role)) {
    throw new Error('No tienes permisos para realizar esta acción');
  }

  return user;
}


/**
 * Verifica el token y el rol dentro de un handler. Si falla, ya responde
 * 401 (sin sesión), 403 (rol insuficiente) o 500 (JWT_SECRET faltante) y
 * devuelve null: el handler solo debe hacer `if (!user) return;`.
 */
export async function authorize(
  req: IncomingMessage,
  res: ServerResponse,
  allowedRoles: UserRole[],
): Promise<AuthUser | null> {
  try {
    return await requireRole(req.headers.authorization, allowedRoles);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    let status = 401;
    let body = 'No autorizado';

    if (message === 'No tienes permisos para realizar esta acción') {
      status = 403;
      body = 'Acceso denegado';
    } else if (message === 'JWT_SECRET no está configurado') {
      console.error(message);
      status = 500;
      body = 'Error interno del servidor';
    }

    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: body }));
    return null;
  }
}
