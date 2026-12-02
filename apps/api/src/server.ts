import { env } from './config/env';
import { buildApp } from './app';
import { sqlite } from './db/client';
import { runMigrations } from './db/migrate';
import { ensureSystemCategories } from './modules/categories/categories.service';

async function main(): Promise<void> {
  runMigrations();
  ensureSystemCategories();

  const app = await buildApp();

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Arresto in corso');
    await app.close();
    sqlite.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
