-- scripts/temp-seed.sql
INSERT INTO categories (name) VALUES ('Sabores'), ('Conos');
INSERT INTO products (category_id, name, price_cents) VALUES
  (1, 'Vainilla', 150),
  (1, 'Mora', 150),
  (2, 'Cono simple', 50);