import http from 'node:http';
import { createWorker } from './worker.mjs';

export function startLocalServer({ port = 9400, worker, allowedOrigins = (process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((value) => value.trim()).filter(Boolean) : ['http://127.0.0.1', 'http://localhost']) } = {}) {
  const localWorker = worker || createWorker({ allowedOrigins });
  const server = http.createServer(async (request, response) => {
    try {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = Buffer.concat(chunks);
      const headers = new Headers();
      for (const [key, value] of Object.entries(request.headers)) if (value) headers.set(key, Array.isArray(value) ? value.join(',') : value);
      const result = await localWorker.fetch(new Request(`http://${request.headers.host || '127.0.0.1'}${request.url}`, { method: request.method, headers, body: body.length ? body : undefined }));
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
    } catch (error) {
      response.writeHead(error.status || 500, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: error.message }));
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ port, worker: localWorker, server, url: `http://127.0.0.1:${port}`, stop: () => new Promise((done) => server.close(done)) })));
}

if (import.meta.url === `file://${process.argv[1]}`) await startLocalServer();
