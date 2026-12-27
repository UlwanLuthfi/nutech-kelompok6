const { createApp, log } = require('./app');
const { createPool, init } = require('./db');

const db = createPool();
db.on('error', (err) => log('ERROR', 'koneksi database terputus', { error: err.message }));

init(db).then(() => {
  const server = createApp(db).listen(3000, () => log('INFO', 'server siap di port 3000'));
  process.on('SIGTERM', () => server.close(() => db.end().then(() => process.exit(0))));
}).catch((err) => {
  log('ERROR', 'gagal start', { error: err.message });
  process.exit(1);
});
