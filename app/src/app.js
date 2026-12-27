const express = require('express');
const client = require('prom-client');
const path = require('path');
const log = (level, message, extra = {}) =>
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), level, message, ...extra }) + '\n');

function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

    const registry = new client.Registry();
  client.collectDefaultMetrics({ register: registry });
  const labelNames = ['method', 'route', 'status'];
  const requests = new client.Counter({ name: 'http_requests_total', help: 'Total request', labelNames, registers: [registry] });
  const duration = new client.Histogram({ name: 'http_request_duration_seconds', help: 'Durasi request', labelNames, registers: [registry] });
  const active = new client.Gauge({ name: 'http_active_requests', help: 'Request aktif', registers: [registry] });

  app.use((req, res, next) => {
    const end = duration.startTimer();
    active.inc();
    res.once('close', () => {
      const labels = { method: req.method, route: req.route ? req.route.path : 'other', status: res.statusCode };
      active.dec();
      requests.inc(labels);
      end(labels);
      let level = 'INFO';
      if (res.statusCode >= 500) level = 'ERROR';
      else if (res.statusCode >= 400) level = 'WARN';
      log(level, 'request', { method: req.method, url: req.originalUrl, status: res.statusCode });
    });
    next();
  });

  app.get('/api/products', async (req, res, next) => {
    try {
      const { rows } = await db.query('SELECT id, name, price FROM products ORDER BY id');
      res.json(rows);
    } catch (err) { next(err); }
  });

  app.get('/health', async (req, res) => {
    // FORCE_UNHEALTHY=true dipakai untuk mendemokan rollback
    if (process.env.FORCE_UNHEALTHY === 'true') return res.status(500).json({ status: 'forced' });
    try {
      await db.query('SELECT 1');
      return res.json({ status: 'ok', version: process.env.APP_VERSION || 'dev' });
    } catch (err) {
      log('ERROR', 'health check gagal', { error: err.message });
      return res.status(503).json({ status: 'db_down' });
    }
  });

  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', registry.contentType);
    res.send(await registry.metrics());
  });

  app.post('/api/orders', async (req, res, next) => {
    const items = req.body && req.body.items;
    const valid = Array.isArray(items) && items.length > 0 && items.every((i) =>
      i && Number.isInteger(i.productId) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 99);
    if (!valid) return res.status(400).json({ error: 'Keranjang tidak valid' });
    try {
      const { rows } = await db.query('SELECT id, price FROM products WHERE id = ANY($1)', [items.map((i) => i.productId)]);
      const prices = new Map(rows.map((r) => [r.id, r.price]));
      if (!items.every((i) => prices.has(i.productId))) return res.status(400).json({ error: 'Produk tidak ditemukan' });
      const total = items.reduce((sum, i) => sum + prices.get(i.productId) * i.qty, 0);
      const result = await db.query('INSERT INTO orders (items, total) VALUES ($1, $2) RETURNING id', [JSON.stringify(items), total]);
      return res.status(201).json({ orderId: result.rows[0].id, total });
    } catch (err) { return next(err); }
  });

  app.use((err, req, res, next) => {
    const status = err.status || 500;
    log(status >= 500 ? 'ERROR' : 'WARN', err.message);
    if (res.headersSent) return next(err);
    return res.status(status).json({ error: 'Permintaan gagal diproses' });
  });

  return app;
}

module.exports = { createApp, log };