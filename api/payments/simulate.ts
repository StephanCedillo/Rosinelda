/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import { authorize } from '../_lib/auth.js';

export type SimPaymentMethod = 'cash' | 'card' | 'transfer';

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

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const authUser = await authorize(req, res, ['admin', 'cashier']);
  if (!authUser) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Método no permitido. Usa POST.' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err instanceof Error && err.message === 'INVALID_JSON') {
      sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición' });
      return;
    }
    sendJson(res, 500, { error: 'Error leyendo la petición' });
    return;
  }

  const method = (body.method ?? body.paymentMethod ?? 'cash') as SimPaymentMethod;
  const amountCents = Math.round(Number(body.amountCents));
  const receivedCents =
    body.receivedCents !== undefined && body.receivedCents !== null
      ? Math.round(Number(body.receivedCents))
      : null;
  const referenceInput =
    typeof body.reference === 'string' && body.reference.trim()
      ? body.reference.trim()
      : null;
  const simulateDecline = Boolean(body.simulateDecline);

  if (!['cash', 'card', 'transfer'].includes(method)) {
    sendJson(res, 400, { error: 'Método de pago inválido. Usa cash, card o transfer.' });
    return;
  }

  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    sendJson(res, 400, { error: 'amountCents debe ser un entero mayor que 0.' });
    return;
  }

  if (simulateDecline || referenceInput?.toUpperCase() === 'DECLINE') {
    sendJson(res, 402, {
      status: 'rejected',
      method,
      amountCents,
      error:
        method === 'card'
          ? 'Pago con tarjeta rechazado por el emisor.'
          : method === 'transfer'
            ? 'Transferencia no verificada o rechazada.'
            : 'Cobro en efectivo rechazado.',
      code: 'PAYMENT_REJECTED',
    });
    return;
  }

  if (method === 'cash') {
    const cashIn = receivedCents ?? amountCents;
    if (!Number.isInteger(cashIn) || cashIn < amountCents) {
      sendJson(res, 400, {
        status: 'rejected',
        method: 'cash',
        amountCents,
        receivedCents: cashIn,
        error: 'El efectivo recibido es menor al monto a cobrar.',
      });
      return;
    }

    sendJson(res, 200, {
      status: 'approved',
      method: 'cash',
      amountCents,
      receivedCents: cashIn,
      changeCents: cashIn - amountCents,
      reference: referenceInput ?? `CASH-${Date.now().toString(36).toUpperCase()}`,
    });
    return;
  }

  if (method === 'card') {
    sendJson(res, 200, {
      status: 'approved',
      method: 'card',
      amountCents,
      receivedCents: null,
      changeCents: null,
      reference: referenceInput ?? `POS-${Date.now().toString(36).toUpperCase()}`,
    });
    return;
  }

  // transfer
  sendJson(res, 200, {
    status: 'approved',
    method: 'transfer',
    amountCents,
    receivedCents: null,
    changeCents: null,
    reference: referenceInput ?? `TRF-${Date.now().toString(36).toUpperCase()}`,
  });
}