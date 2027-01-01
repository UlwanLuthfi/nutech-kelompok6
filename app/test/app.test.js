const request = require('supertest');
const { createApp } = require('../src/app');
const { createPool, init } = require('../src/db');

const fakeDb = () => ({
  query: jest.fn(async (sql) => {
    if (sql.startsWith('INSERT INTO orders')) return { rows: [{ id: 7 }] };
    return { rows: [{ id: 1, name: 'Mouse', price: 1000 }] };
  })
});
const brokenDb = { query: async () => { throw new Error('down'); } };
const order = (db, items) => request(createApp(db)).post('/api/orders').send({ items });

test('health 200 jika database hidup', async () => {
  await request(createApp(fakeDb())).get('/health').expect(200);
});
test('health 503 jika database mati', async () => {
  await request(createApp(brokenDb)).get('/health').expect(503);
});
test('health 500 jika dipaksa gagal', async () => {
  process.env.FORCE_UNHEALTHY = 'true';
  await request(createApp(fakeDb())).get('/health').expect(500);
  delete process.env.FORCE_UNHEALTHY;
});
test('daftar produk dan error database', async () => {
  const res = await request(createApp(fakeDb())).get('/api/products').expect(200);
  expect(res.body).toHaveLength(1);
  await request(createApp(brokenDb)).get('/api/products').expect(500);
});
test('checkout menghitung total di server', async () => {
  const res = await order(fakeDb(), [{ productId: 1, qty: 3 }]).expect(201);
  expect(res.body).toEqual({ orderId: 7, total: 3000 });
});
test('checkout menolak input salah', async () => {
  await order(fakeDb(), []).expect(400);
  await order(fakeDb(), [{ productId: 1, qty: -1 }]).expect(400);
  await order(fakeDb(), [{ productId: 9, qty: 1 }]).expect(400);
  await order(brokenDb, [{ productId: 1, qty: 1 }]).expect(500);
});
test('metrics tersedia', async () => {
  const res = await request(createApp(fakeDb())).get('/metrics').expect(200);
  expect(res.text).toContain('http_requests_total');
});
test('init database dan pembuatan pool', async () => {
  const db = fakeDb();
  await init(db);
  expect(db.query).toHaveBeenCalledTimes(3);
  await createPool().end();
});
