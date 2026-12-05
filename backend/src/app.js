import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import rolesRoutes from './modules/roles/roles.routes.js';
import settingsRoutes from './modules/settings/settings.routes.js';
import categoriesRoutes from './modules/categories/categories.routes.js';
import productsRoutes from './modules/products/products.routes.js';
import tablesRoutes from './modules/tables/tables.routes.js';
import menuRoutes from './modules/menu/menu.routes.js';
import ordersRoutes from './modules/orders/orders.routes.js';
import customersRoutes from './modules/customers/customers.routes.js';
import reservationsRoutes from './modules/reservations/reservations.routes.js';
import reportsRoutes from './modules/reports/reports.routes.js';
import maintenanceRoutes from './modules/maintenance/maintenance.routes.js';
import filesRoutes from './modules/files/files.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  if (env.frontendOrigin) {
    app.use(cors({ origin: env.frontendOrigin, credentials: true }));
  }
  app.use(express.json({ limit: '1mb' }));

  app.use('/health', healthRoutes);
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/roles', rolesRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/products', productsRoutes);
  app.use('/api/tables', tablesRoutes);
  app.use('/api/public/menu', menuRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/customers', customersRoutes);
  app.use('/api/reservations', reservationsRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/maintenance', maintenanceRoutes);
  app.use('/api/files', filesRoutes);

  // Sirve el frontend compilado (una sola instancia en Render).
  const dist = path.resolve(__dirname, '../../frontend/dist');
  app.use(express.static(dist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/health')) return next();
    res.sendFile(path.join(dist, 'index.html'), (err) => {
      if (err) next();
    });
  });

  app.use((req, res) => res.status(404).json({ error: 'No encontrado' }));
  app.use((err, req, res, _next) => {
    if (err?.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'La imagen supera el tamaño máximo permitido.' });
    }

    const status = Number(err?.status) || 500;
    if (status >= 500) console.error(err?.stack || err?.message || err);
    return res.status(status).json({
      error: status >= 500 ? 'Error interno del servidor' : err.message,
    });
  });

  return app;
}
