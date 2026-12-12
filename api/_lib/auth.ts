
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
