import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import type { Connect, Plugin } from 'vite';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

/** Sert le site Docusaurus déjà construit sous /docs/, sans serveur supplémentaire. */
export function serveDocsBuild(docsRoot: string): Plugin {
  const root = resolve(docsRoot);

  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url || !existsSync(root)) return next();

    let pathname: string;
    try {
      pathname = decodeURIComponent(req.url.split('?')[0]);
    } catch {
      return next();
    }

    const relative = normalize(pathname).replace(/^[/\\]+|\.\.[/\\]/g, '');
    let file = resolve(root, relative);
    if (!file.startsWith(root + sep) && file !== root) return next();

    if (!existsSync(file) || statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file) && !extname(file)) file += '.html';
    if (!existsSync(file)) file = join(root, '404.html');
    if (!existsSync(file)) return next();

    res.setHeader('Content-Type', MIME[extname(file).toLowerCase()] ?? 'application/octet-stream');
    createReadStream(file).on('error', () => { if (!res.headersSent) next(); }).pipe(res);
  };

  return {
    name: 'serve-docs-build',
    configureServer(server) { server.middlewares.use('/docs', middleware); },
    configurePreviewServer(server) { server.middlewares.use('/docs', middleware); },
  };
}
