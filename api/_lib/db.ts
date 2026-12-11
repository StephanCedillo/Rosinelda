// api/_lib/db.ts
/// <reference types="node" />

import { createClient } from '@libsql/client';
import { env } from 'node:process';

export const db = createClient({
  url: env.TURSO_DATABASE_URL!,
  authToken: env.TURSO_AUTH_TOKEN,
});