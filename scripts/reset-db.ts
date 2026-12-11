import { config } from 'dotenv';
import path from 'node:path';

config({ path: path.resolve(process.cwd(), '.env.local'), override: true });

import { db } from '../api/_lib/db';

const TABLES_TO_CLEAR = [
  'sale_items',
  'sales',
  'inventory_movements',
  'recipes',
  'promotion_products',
  'promotions',
  'products',
  'supplies',
  'categories',
  'users',
  'settings',
];

async function resetDb() {
  await db.execute('PRAGMA foreign_keys = OFF');

  for (const table of TABLES_TO_CLEAR) {
    try {
      await db.execute(`DELETE FROM ${table}`);
      await db.execute({
        sql: 'DELETE FROM sqlite_sequence WHERE name = ?',
        args: [table],
      });
      console.log(`Limpiada: ${table}`);
    } catch (err) {
      console.warn(`Aviso en ${table} (verifica si existe o tiene otro nombre):`, err);
    }
  }

  await db.execute('PRAGMA foreign_keys = ON');
  console.log('\nReset completado.');
}

resetDb().catch((error) => {
  console.error('Error ejecutando reset-db:', error);
  process.exit(1);
});