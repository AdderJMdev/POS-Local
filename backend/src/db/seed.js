import { bootstrapDatabase } from './bootstrap.js';
import { closePool } from './pool.js';

async function main() {
  await bootstrapDatabase({ seedDemo: true });
  console.log('Seed completado.');
}

main()
  .catch((err) => {
    console.error('Error en seed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
