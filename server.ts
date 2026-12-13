import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { handleApiRequest, type ServerEnv } from './server/api.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);

  // Preserve exact raw bytes for all /api/* requests (required for Paystack HMAC-SHA512 verification)
  app.use('/api', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => {
    try {
      const host = req.get('host') || `localhost:${PORT}`;
      const protocol = req.protocol || 'http';
      const targetUrl = `${protocol}://${host}${req.originalUrl}`;

      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === 'string') {
          headers.set(key, value);
        } else if (Array.isArray(value)) {
          for (const item of value) {
            headers.append(key, item);
          }
        }
      }

      const method = req.method.toUpperCase();
      let body: Uint8Array | undefined;
      if (method !== 'GET' && method !== 'HEAD' && Buffer.isBuffer(req.body)) {
        body = new Uint8Array(
          req.body.buffer,
          req.body.byteOffset,
          req.body.byteLength,
        );
      }

      const webRequest = new Request(targetUrl, {
        method,
        headers,
        body: body ? (body as unknown as BodyInit) : undefined,
      });

      const webResponse = await handleApiRequest(
        webRequest,
        process.env as ServerEnv,
      );

      res.status(webResponse.status);
      webResponse.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });

      const responseBytes = Buffer.from(await webResponse.arrayBuffer());
      res.send(responseBytes);
    } catch {
      res.status(500).json({ error: 'Internal server error.' });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled ? { hmr: false } : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Homeboys* server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
