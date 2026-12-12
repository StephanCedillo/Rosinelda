/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import { authorize } from '../_lib/auth.js';
import { db } from '../_lib/db.js';

const CONTACT_KEY = 'contact_info';

export interface ContactSettingsPayload {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
}

const EMPTY_CONTACT: ContactSettingsPayload = {
  businessName: '',
  address: '',
  phone: '',
  email: '',
  hours: '',
};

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

function normalizeString(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function parseStoredContact(rawValue: unknown): ContactSettingsPayload {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return { ...EMPTY_CONTACT };
  }
  try {
    const parsed = JSON.parse(rawValue) as Record<string, unknown>;
    return {
      businessName: normalizeString(parsed.businessName ?? parsed.business_name),
      address: normalizeString(parsed.address),
      phone: normalizeString(parsed.phone),
      email: normalizeString(parsed.email),
      hours: normalizeString(parsed.hours ?? parsed.opening_hours),
    };
  } catch {
    return { ...EMPTY_CONTACT };
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (req.method === 'GET') {
      const result = await db.execute({
        sql: 'SELECT value FROM settings WHERE key = ? LIMIT 1',
        args: [CONTACT_KEY],
      });

      const contact = parseStoredContact(result.rows[0]?.value);
      sendJson(res, 200, contact);
      return;
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const adminUser = await authorize(req, res, ['admin']);
      if (!adminUser) return;

      const body = await readJsonBody(req);

      const nextContact: ContactSettingsPayload = {
        businessName: normalizeString(body.businessName ?? body.business_name),
        address: normalizeString(body.address),
        phone: normalizeString(body.phone),
        email: normalizeString(body.email),
        hours: normalizeString(body.hours ?? body.opening_hours),
      };

      await db.execute({
        sql: `
          INSERT INTO settings (key, value)
          VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value
        `,
        args: [CONTACT_KEY, JSON.stringify(nextContact)],
      });

      sendJson(res, 200, {
        ...nextContact,
        message: 'Información de contacto actualizada correctamente',
      });
      return;
    }

    res.setHeader('Allow', 'GET, PUT, PATCH');
    sendJson(res, 405, { error: 'Método no permitido' });
  } catch (err) {
    if (err instanceof Error && err.message === 'INVALID_JSON') {
      sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición' });
      return;
    }
    console.error('Error en /api/settings/contact:', err);
    sendJson(res, 500, { error: 'Error interno al procesar la información de contacto' });
  }
}