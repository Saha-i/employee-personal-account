'use strict';

// Мини-сервер кабинета сотрудника


const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

// Наружу — только страницы и файлы интерфейса; .map и исходники не отдаём.
const ALLOWED_EXT = new Set(Object.keys(MIME));

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; '));
}

function sendText(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname.replace(/^\/+/, ''));
  } catch {
    return sendText(res, 400, 'Некорректный путь');
  }
  if (!rel) rel = 'index.html';
  if (rel.includes('..') || rel.includes('\0')) return sendText(res, 400, 'Некорректный путь');

  const allowed =
    rel === 'index.html' ||
    rel === 'cabinet.html' ||
    rel === 'support.html' ||
    rel.startsWith('assets/') ||
    rel.startsWith('bootstrap/css/');
  if (!allowed) return sendText(res, 404, 'Страница не найдена');
  if (!ALLOWED_EXT.has(path.extname(rel).toLowerCase())) return sendText(res, 404, 'Страница не найдена');

  const abs = path.join(ROOT, rel);
  if (!abs.startsWith(ROOT + path.sep)) return sendText(res, 400, 'Некорректный путь');

  fs.stat(abs, (err, stat) => {
    if (err || !stat.isFile()) return sendText(res, 404, 'Страница не найдена');
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(abs)] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(abs).on('error', () => res.destroy()).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  securityHeaders(res);
  try {
    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    } catch {
      return sendText(res, 400, 'Некорректный запрос');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendText(res, 405, 'Метод не поддерживается');
    serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendText(res, 500, 'Внутренняя ошибка сервера');
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Кабинет сотрудника: http://${HOST}:${PORT}`);
});
