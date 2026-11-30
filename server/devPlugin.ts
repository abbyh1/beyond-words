import type { Plugin } from 'vite';
import { loadEnv } from 'vite';

/**
 * Mounts server/reflect.ts at /api/reflect inside `vite dev`, so the AI endpoint works locally.
 * Reads ANTHROPIC_API_KEY (no VITE_ prefix) from .env.local, so the key never reaches the client.
 */
export default function reflectDevPlugin(): Plugin {
  return {
    name: 'beyond-words-reflect-dev',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      server.middlewares.use('/api/reflect', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
        let raw = '';
        req.on('data', (chunk) => {
          raw += chunk;
          if (raw.length > 16_000) req.destroy();
        });
        req.on('end', async () => {
          let status = 500;
          let body: Record<string, unknown> = { error: 'Server error' };
          try {
            const mod = await server.ssrLoadModule('/server/reflect.ts') as typeof import('./reflect');
            const result = await mod.handleReflect(JSON.parse(raw || '{}'), {
              ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY,
              REFLECT_MODEL: env.REFLECT_MODEL,
            });
            status = result.status;
            body = result.body;
          } catch (error) {
            server.config.logger.error(`[reflect] ${(error as Error).message}`);
          }
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        });
      });
    },
  };
}
