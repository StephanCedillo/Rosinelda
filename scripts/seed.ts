
import { hash } from 'bcryptjs';
import { db } from '../api/_lib/db';

async function createUser(
  name: string,
  email: string,
  password: string,
  role: 'admin' | 'cashier',
) {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await db.execute({
    sql: 'SELECT id FROM users WHERE email = ? LIMIT 1',
    args: [normalizedEmail],
  });

  if (existing.rows.length > 0) {
    console.log(`Ya existe: ${normalizedEmail}`);
    return;
  }

  const passwordHash = await hash(password, 12);

  await db.execute({
    sql: `
      INSERT INTO users (name, email, password_hash, role, active)
      VALUES (?, ?, ?, ?, 1)
    `,
    args: [name, normalizedEmail, passwordHash, role],
  });

  console.log(`Usuario creado: ${normalizedEmail} (${role})`);
}

async function seed() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const cashierEmail = process.env.CASHIER_EMAIL;
  const cashierPassword = process.env.CASHIER_PASSWORD;

  if (!adminEmail || !adminPassword || !cashierEmail || !cashierPassword) {
    throw new Error('Faltan variables de entorno para crear los usuarios');
  }

  if (adminEmail.trim().toLowerCase() === cashierEmail.trim().toLowerCase()) {
    throw new Error('El administrador y el cajero deben tener correos distintos');
  }

  await createUser(
    'Administrador',
    adminEmail,
    adminPassword,
    'admin',
  );

  await createUser(
    'Cajero',
    cashierEmail,
    cashierPassword,
    'cashier',
  );

  console.log('Seed completado.');
}

seed().catch((error) => {
  console.error('Error ejecutando seed:', error);
  process.exit(1);
});
