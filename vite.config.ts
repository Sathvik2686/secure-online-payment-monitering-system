import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { randomUUID } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath, URL } from 'node:url';
import type { Plugin } from 'vite';

const databasePath = fileURLToPath(new URL('./db.json', import.meta.url));

interface LocalDatabase {
  accounts: unknown[];
  transactions: unknown[];
  alerts: unknown[];
  active_user_id: string | null;
}

function isLocalDatabase(value: unknown): value is LocalDatabase {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    Array.isArray(record.accounts) &&
    Array.isArray(record.transactions) &&
    Array.isArray(record.alerts) &&
    (typeof record.active_user_id === 'string' || record.active_user_id === null)
  );
}

async function loadDatabase(): Promise<LocalDatabase> {
  const contents = await readFile(databasePath, 'utf8');
  const database: unknown = JSON.parse(contents);
  if (!isLocalDatabase(database)) {
    throw new Error('db.json must contain accounts, transactions, alerts, and active_user_id.');
  }
  return database;
}

async function readRequestBody(request: IncomingMessage): Promise<string> {
  let contents = '';
  let size = 0;
  for await (const chunk of request) {
    size += Buffer.byteLength(chunk);
    if (size > 1_000_000) throw new Error('The local database request is too large.');
    contents += chunk.toString();
  }
  return contents;
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.end(JSON.stringify(body));
}

function databaseMiddleware(
  request: IncomingMessage,
  response: ServerResponse,
): void {
  const address = request.socket.remoteAddress ?? '';
  if (
    address &&
    address !== '::1' &&
    !address.startsWith('127.') &&
    !address.startsWith('::ffff:127.')
  ) {
    sendJson(response, 403, { error: 'The demo database is only available locally.' });
    return;
  }

  void (async () => {
    if (request.method === 'GET') {
      sendJson(response, 200, await loadDatabase());
      return;
    }

    if (request.method !== 'PUT') {
      response.setHeader('Allow', 'GET, PUT');
      sendJson(response, 405, { error: 'Use GET or PUT for the local demo database.' });
      return;
    }

    const body: unknown = JSON.parse(await readRequestBody(request));
    if (!isLocalDatabase(body)) {
      sendJson(response, 400, { error: 'Invalid local database format.' });
      return;
    }

    const temporaryPath = `${databasePath}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(body, null, 2)}\n`, 'utf8');
    await rename(temporaryPath, databasePath);
    sendJson(response, 200, { saved: true });
  })().catch((error: unknown) => {
    if (response.headersSent) return;
    const message = error instanceof Error ? error.message : 'Local database request failed.';
    sendJson(response, 500, { error: message });
    console.error('Local db.json API error', error);
  });
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-json-demo-database',
      configureServer(server) {
        server.middlewares.use('/api/demo-db', databaseMiddleware);
      },
      configurePreviewServer(server) {
        server.middlewares.use('/api/demo-db', databaseMiddleware);
      },
    } satisfies Plugin,
  ],
  server: {
    host: '127.0.0.1',
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
