
import { db } from '../api/_lib/db';

async function check() {
  const tables = await db.execute(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
    ORDER BY name
  `);

  console.log('TABLAS EXISTENTES:', tables.rows);

  const categories = await db.execute(
    'SELECT * FROM categories'
  );

  console.log('CATEGORÍAS:', categories.rows);
}

check().catch(console.error);
