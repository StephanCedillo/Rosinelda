// api/_lib/errors.ts
import type { VercelResponse } from '@vercel/node';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function sendError(res: VercelResponse, e: unknown) {
  if (e instanceof ApiError) {
    return res.status(e.status).json({ error: e.message });
  }
  console.error(e);
  return res.status(500).json({ error: 'Error interno del servidor' });
}