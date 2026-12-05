import { ensureAuthSchema } from './authSetup.js';
import { closePool, pool } from './pool.js';

async function main() {
  await ensureAuthSchema();
  const [[row]] = await pool.query('SELECT current_database() AS name');
  console.log(`Base de datos PostgreSQL lista: ${row?.name || 'pos_local'}`);
}

main()
  .catch((err) => {
    console.error('Error al preparar la base de datos:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
