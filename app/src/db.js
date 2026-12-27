const { Pool } = require('pg');

const createPool = () => new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'nutech',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'nutech'
});

async function init(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY, name TEXT UNIQUE NOT NULL, price INTEGER NOT NULL)`);
  await db.query(`CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY, items JSONB NOT NULL, total INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now())`);
  await db.query(`INSERT INTO products (name, price) VALUES
    ('Keyboard mekanik', 450000), ('Mouse nirkabel', 175000), ('Headset', 320000)
    ON CONFLICT (name) DO NOTHING`);
}

module.exports = { createPool, init };
