import http from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { pingDb } from './db/pool.js';
import { ensureAuthSchema } from './db/authSetup.js';

async function main() {
  await pingDb();
  await ensureAuthSchema();
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: '*' } });
  app.set('io', io);

  io.on('connection', (socket) => {
    socket.on('join', (room) => { if (typeof room === 'string' && room) socket.join(room); });
  });

  server.listen(env.port, () => {
    console.log(`POS local escuchando en http://localhost:${env.port}`);
  });
}

main().catch((err) => {
  console.error('No se pudo iniciar el servidor:', err.message);
  process.exit(1);
});
