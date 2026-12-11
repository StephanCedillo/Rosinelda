
import { db } from '../api/_lib/db';

async function test() {
  const result = await db.execute({
    sql: `INSERT INTO categories (name) VALUES (?)`,
    args: ['Categoria de prueba']
  });

  console.log('Resultado INSERT:', result);

  const categories = await db.execute(
    'SELECT * FROM categories'
  );

  console.log('Categorías:', categories.rows);
}

test().catch(console.error);
