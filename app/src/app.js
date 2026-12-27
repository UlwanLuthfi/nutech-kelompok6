const express = require('express');

const log = (level, message, extra = {}) =>
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), level, message, ...extra }) + '\n');

function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/products', async (req, res, next) => {
    try {
      const { rows } = await db.query('SELECT id, name, price FROM products ORDER BY id');
      res.json(rows);
    } catch (err) { next(err); }
  });

  return app;
}

module.exports = { createApp, log };