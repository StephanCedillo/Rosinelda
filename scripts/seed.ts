import { hash } from 'bcryptjs';
import 'dotenv/config';
import fs from 'node:fs';
import { config } from 'dotenv';
import path from 'node:path';
config({ path: path.resolve(process.cwd(), '.env.local') });

import { db } from '../api/_lib/db';

type CategoryName =
  | 'Preparaciones'
  | 'Bebidas'
  | 'Helados'
  | 'Alimentos'
  | 'Sabores'
  | 'Conos'
  | 'Toppings';

interface SeedSupply {
  name: string;
  unit: 'g' | 'ml' | 'unidad';
  stock: number;
  minStock: number;
}

interface SeedRecipeItem {
  supplyName: string;
  quantity: number;
}

interface SeedProduct {
  code: string;
  categoryName: CategoryName;
  name: string;
  description: string;
  priceCents: number;
  /** Nombre de archivo dentro de scripts/seed-images/ (opcional) */
  imageFile?: string;
  recipe: SeedRecipeItem[];
}

const CATEGORIES: CategoryName[] = [
  'Preparaciones',
  'Bebidas',
  'Helados',
  'Alimentos',
  'Sabores',
  'Conos',
  'Toppings',
];

const SUPPLIES: SeedSupply[] = [
  { name: 'Base helado (granel)', unit: 'g', stock: 10000, minStock: 1500 },
  { name: 'Frutas y crema', unit: 'g', stock: 6000, minStock: 1000 },
  { name: 'Toppings y salsas', unit: 'g', stock: 5000, minStock: 800 },
  { name: 'Base bebida / café / leche', unit: 'ml', stock: 12000, minStock: 2000 },
  { name: 'Cono de barquillo', unit: 'unidad', stock: 300, minStock: 50 },
  { name: 'Pan / masa / empaque alimento', unit: 'unidad', stock: 250, minStock: 40 },
];

const PRODUCTS: SeedProduct[] = [
  {
    code: '01',
    categoryName: 'Preparaciones',
    name: 'Copa Rosinelda',
    description: 'Preparación especial de la casa',
    priceCents: 350,
    imageFile: '01-copa-rosinelda.jpg',
    recipe: [
      { supplyName: 'Base helado (granel)', quantity: 120 },
      { supplyName: 'Toppings y salsas', quantity: 25 },
    ],
  },
  {
    code: '02',
    categoryName: 'Preparaciones',
    name: 'Copa tropical',
    description: 'Copa artesanal con toque frutal',
    priceCents: 350,
    imageFile: '02-copa-tropical.jpg',
    recipe: [
      { supplyName: 'Base helado (granel)', quantity: 100 },
      { supplyName: 'Frutas y crema', quantity: 60 },
    ],
  },
  {
    code: '03',
    categoryName: 'Preparaciones',
    name: 'Copa amor',
    description: 'Copa especial de helado y complementos',
    priceCents: 350,
    imageFile: '03-copa-amor.jpg',
    recipe: [
      { supplyName: 'Base helado (granel)', quantity: 110 },
      { supplyName: 'Toppings y salsas', quantity: 30 },
    ],
  },
  {
    code: '04',
    categoryName: 'Preparaciones',
    name: 'Copa mix',
    description: 'Combinación variada de helado y toppings',
    priceCents: 350,
    imageFile: '04-copa-mix.jpg',
    recipe: [
      { supplyName: 'Base helado (granel)', quantity: 110 },
      { supplyName: 'Toppings y salsas', quantity: 25 },
    ],
  },
  {
    code: '05',
    categoryName: 'Preparaciones',
    name: 'Copa payaso',
    description: 'Copa infantil decorada',
    priceCents: 300,
    imageFile: '05-copa-payaso.jpg',
    recipe: [
      { supplyName: 'Base helado (granel)', quantity: 90 },
      { supplyName: 'Toppings y salsas', quantity: 20 },
    ],
  },
  {
    code: '06',
    categoryName: 'Preparaciones',
    name: 'Banana split',
    description: 'Clásico banana split artesanal',
    priceCents: 400,
    imageFile: '06-banana-split.jpg',
    recipe: [
      { supplyName: 'Base helado (granel)', quantity: 120 },
      { supplyName: 'Frutas y crema', quantity: 80 },
      { supplyName: 'Toppings y salsas', quantity: 25 },
    ],
  },
  {
    code: '07',
    categoryName: 'Preparaciones',
    name: 'Fresas con crema',
    description: 'Fresas frescas con crema',
    priceCents: 325,
    imageFile: '07-fresas-con-crema.jpg',
    recipe: [{ supplyName: 'Frutas y crema', quantity: 150 }],
  },
  {
    code: '08',
    categoryName: 'Preparaciones',
    name: 'Duraznos con crema',
    description: 'Duraznos con crema',
    priceCents: 325,
    imageFile: '08-duraznos-con-crema.jpg',
    recipe: [{ supplyName: 'Frutas y crema', quantity: 150 }],
  },
  {
    code: '09',
    categoryName: 'Preparaciones',
    name: 'Ensalada de frutas',
    description: 'Frutas variadas de temporada',
    priceCents: 300,
    imageFile: '09-ensalada-de-frutas.jpg',
    recipe: [{ supplyName: 'Frutas y crema', quantity: 160 }],
  },
  {
    code: '10',
    categoryName: 'Preparaciones',
    name: 'Copa frisky',
    description: 'Copa refrescante de la casa',
    priceCents: 350,
    imageFile: '10-copa-frisky.jpg',
    recipe: [
      { supplyName: 'Base helado (granel)', quantity: 100 },
      { supplyName: 'Toppings y salsas', quantity: 25 },
    ],
  },
  {
    code: '11',
    categoryName: 'Bebidas',
    name: 'Frozen de sabores',
    description: 'Bebida frozen artesanal',
    priceCents: 250,
    imageFile: '11-frozen-de-sabores.jpg',
    recipe: [{ supplyName: 'Base bebida / café / leche', quantity: 250 }],
  },
  {
    code: '12',
    categoryName: 'Bebidas',
    name: 'Granizados de sabores',
    description: 'Granizado refrescante de sabores',
    priceCents: 200,
    imageFile: '12-granizados-de-sabores.jpg',
    recipe: [{ supplyName: 'Base bebida / café / leche', quantity: 250 }],
  },
  {
    code: '13',
    categoryName: 'Bebidas',
    name: 'Granizado natural',
    description: 'Granizado natural refrescante',
    priceCents: 200,
    imageFile: '13-granizado-natural.jpg',
    recipe: [{ supplyName: 'Base bebida / café / leche', quantity: 250 }],
  },
  {
    code: '14',
    categoryName: 'Helados',
    name: 'Helados de palo',
    description: 'Helado artesanal de palo',
    priceCents: 125,
    imageFile: '14-helados-de-palo.jpg',
    recipe: [{ supplyName: 'Base helado (granel)', quantity: 85 }],
  },
  {
    code: '15',
    categoryName: 'Alimentos',
    name: 'Sánduches',
    description: 'Sánduche recién preparado',
    priceCents: 300,
    imageFile: '15-sanduches.jpg',
    recipe: [{ supplyName: 'Pan / masa / empaque alimento', quantity: 1 }],
  },
  {
    code: '16',
    categoryName: 'Preparaciones',
    name: 'Crepes',
    description: 'Crepe artesanal con acompañamiento',
    priceCents: 350,
    imageFile: '16-crepes.jpg',
    recipe: [
      { supplyName: 'Pan / masa / empaque alimento', quantity: 1 },
      { supplyName: 'Toppings y salsas', quantity: 25 },
    ],
  },
  {
    code: '17',
    categoryName: 'Preparaciones',
    name: 'Waffles',
    description: 'Waffle recién preparado',
    priceCents: 350,
    imageFile: '17-waffles.jpg',
    recipe: [
      { supplyName: 'Pan / masa / empaque alimento', quantity: 1 },
      { supplyName: 'Toppings y salsas', quantity: 25 },
    ],
  },
  {
    code: '18',
    categoryName: 'Alimentos',
    name: 'Desayuno',
    description: 'Opción de desayuno de la casa',
    priceCents: 400,
    imageFile: '18-desayuno.jpg',
    recipe: [{ supplyName: 'Pan / masa / empaque alimento', quantity: 1 }],
  },
  {
    code: '19',
    categoryName: 'Bebidas',
    name: 'Affogato',
    description: 'Helado con café expreso',
    priceCents: 275,
    imageFile: '19-afogato.jpg',
    recipe: [
      { supplyName: 'Base helado (granel)', quantity: 75 },
      { supplyName: 'Base bebida / café / leche', quantity: 60 },
    ],
  },
  {
    code: '20',
    categoryName: 'Bebidas',
    name: 'Latte frío',
    description: 'Café con leche frío',
    priceCents: 250,
    imageFile: '20-late-frio.jpg',
    recipe: [{ supplyName: 'Base bebida / café / leche', quantity: 240 }],
  },
];

function loadBlobUrls(): Record<string, string> {
  const jsonPath = path.resolve(process.cwd(), 'scripts/blob-images.json');
  if (!fs.existsSync(jsonPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as Record<string, string>;
  } catch {
    return {};
  }
}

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

async function seedCatalogAndInventory(blobUrls: Record<string, string>) {
  const categoryIds = new Map<string, number>();
  for (const catName of CATEGORIES) {
    await db.execute({
      sql: 'INSERT OR IGNORE INTO categories (name) VALUES (?)',
      args: [catName],
    });

    const row = await db.execute({
      sql: 'SELECT id FROM categories WHERE name = ? LIMIT 1',
      args: [catName],
    });

    if (row.rows.length > 0) {
      categoryIds.set(catName, Number(row.rows[0].id));
    }
  }

  const supplyIds = new Map<string, number>();
  for (const supply of SUPPLIES) {
    await db.execute({
      sql: `
        INSERT OR IGNORE INTO supplies (name, unit, stock, min_stock, active)
        VALUES (?, ?, ?, ?, 1)
      `,
      args: [supply.name, supply.unit, supply.stock, supply.minStock],
    });

    const row = await db.execute({
      sql: 'SELECT id FROM supplies WHERE name = ? LIMIT 1',
      args: [supply.name],
    });

    if (row.rows.length > 0) {
      supplyIds.set(supply.name, Number(row.rows[0].id));
    }
  }

  for (const product of PRODUCTS) {
    const categoryId = categoryIds.get(product.categoryName);
    if (!categoryId) continue;

    const imageUrl =
      product.imageFile && blobUrls[product.imageFile]
        ? blobUrls[product.imageFile]
        : null;

    const existingProduct = await db.execute({
      sql: `
        SELECT id FROM products
        WHERE name = ? AND category_id = ?
        LIMIT 1
      `,
      args: [product.name, categoryId],
    });

    let productId: number;

    if (existingProduct.rows.length > 0) {
      productId = Number(existingProduct.rows[0].id);
      if (imageUrl) {
        await db.execute({
          sql: `
            UPDATE products
            SET image_url = ?, updated_at = datetime('now')
            WHERE id = ?
          `,
          args: [imageUrl, productId],
        });
      }
    } else {
      const inserted = await db.execute({
        sql: `
          INSERT INTO products (
            category_id, name, description, price_cents, image_url, active
          )
          VALUES (?, ?, ?, ?, ?, 1)
        `,
        args: [
          categoryId,
          product.name,
          product.description,
          product.priceCents,
          imageUrl,
        ],
      });
      productId = Number(inserted.lastInsertRowid);
    }

    for (const item of product.recipe) {
      const supplyId = supplyIds.get(item.supplyName);
      if (!supplyId) continue;

      await db.execute({
        sql: `
          INSERT OR IGNORE INTO recipes (product_id, supply_id, quantity)
          VALUES (?, ?, ?)
        `,
        args: [productId, supplyId, item.quantity],
      });
    }
  }

  console.log('20 productos, categorías, insumos y recetas cargados.');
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

  const blobUrls = loadBlobUrls();

  await createUser('Administrador', adminEmail, adminPassword, 'admin');
  await createUser('Cajero', cashierEmail, cashierPassword, 'cashier');
  await seedCatalogAndInventory(blobUrls);

  console.log('Seed completado.');
}

seed().catch((error) => {
  console.error('Error ejecutando seed:', error);
  process.exit(1);
});