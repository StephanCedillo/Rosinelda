import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getAuthenticatedUser } from '../_lib/auth.js';
import { sendError } from '../_lib/errors.js';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  try {
    const user = await getAuthenticatedUser(req.headers.authorization);
    return res.status(200).json({ user });
  } catch (error) {
    return sendError(res, error);
  }
}