import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: Number(env.WEB_PORT ?? 5173),
      proxy: {
        // In sviluppo le chiamate /api vanno al server Fastify.
        '/api': env.API_PROXY_TARGET ?? 'http://127.0.0.1:3001',
      },
    },
  };
});
