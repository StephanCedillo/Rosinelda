
import { readFileSync } from 'node:fs';
import { db } from '../api/_lib/db';

async function migrate() {
  const file = process.argv[2] ?? 'scripts/schema.sql';
  const sql = readFileSync(file, 'utf8');

  console.log('Ejecutando archivo:', file);

  await db.executeMultiple(sql);

  const result = await db.execute(
    'SELECT COUNT(*) AS total FROM categories'
  );

  console.log('Total de categorías:', result.rows);
  console.log(`Ejecutado: ${file}`);
}

migrate().catch((error) => {
  console.error('Error ejecutando migración:', error);
  process.exit(1);
});
