import type { VercelResponse } from '@vercel/node';

export class ApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function sendError(res: VercelResponse, error: unknown) {
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  if (error instanceof Error) {
    if (error.message === 'No autorizado' || error.message === 'Token inválido') {
      return res.status(401).json({ error: 'No autorizado' });
    }
    if (error.message === 'No tienes permisos para realizar esta acción') {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
  }

  console.error('Unhandled API error:', error);
  return res.status(500).json({ error: 'Error interno del servidor' });
}