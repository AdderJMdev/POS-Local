import http from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { closePool, pingDb } from './db/pool.js';
import { bootstrapDatabase } from './db/bootstrap.js';

async function main() {
  await pingDb();
  await bootstrapDatabase();

  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, env.frontendOrigin
    ? { cors: { origin: env.frontendOrigin, credentials: true } }
    : {});
  app.set('io', io);

  io.on('connection', (socket) => {
    socket.on('join', (room) => { if (typeof room === 'string' && room) socket.join(room); });
  });

  server.listen(env.port, '0.0.0.0', () => {
    console.log(`POS local escuchando en el puerto ${env.port}`);
  });

  let closing = false;
  const shutdown = async (signal) => {
    if (closing) return;
    closing = true;
    console.log(`Cerrando servidor (${signal})...`);
    const force = setTimeout(() => process.exit(1), 10000);
    force.unref();
    io.close();
    await new Promise((resolve) => server.close(resolve));
    await closePool();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('No se pudo iniciar el servidor:', err.message);
  process.exit(1);
});
