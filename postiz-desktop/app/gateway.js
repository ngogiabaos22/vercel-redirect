// The one address of the app (what nginx does in Postiz's Docker image):
// /api goes to the backend, /uploads to the media folder, the rest to the
// frontend.
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const types = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif',
  '.bmp': 'image/bmp', '.tif': 'image/tiff', '.tiff': 'image/tiff',
  '.mp4': 'video/mp4',
};

const createGateway = ({ ports, uploads, hosts, onConnected }) => {
  // one-time links that open the user's own browser already signed in
  const handoffs = new Map();
  const agent = new http.Agent({ keepAlive: true });

  const sendUpload = (req, res, pathname) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405).end();
    }
    const root = path.resolve(uploads);
    const file = path.resolve(root, `.${pathname.slice('/uploads'.length)}`);
    if (!file.startsWith(root + path.sep)) {
      return res.writeHead(404).end();
    }
    fs.stat(file, (error, stat) => {
      if (error || !stat.isFile()) {
        return res.writeHead(404).end();
      }
      const headers = {
        'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'none'; script-src 'none'; frame-ancestors 'none'; sandbox",
        'Accept-Ranges': 'bytes',
        'Last-Modified': stat.mtime.toUTCString(),
      };
      let start = 0;
      let end = stat.size - 1;
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      const ranged = range && (range[1] || range[2]);
      if (ranged) {
        start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
        end = range[1] && range[2] ? Math.min(Number(range[2]), end) : end;
        if (start > end) {
          return res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end();
        }
        headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
      }
      headers['Content-Length'] = Math.max(0, end - start + 1);
      res.writeHead(ranged ? 206 : 200, headers);
      if (req.method === 'HEAD' || !stat.size) {
        return res.end();
      }
      fs.createReadStream(file, { start, end })
        .on('error', () => res.destroy())
        .pipe(res);
    });
  };

  const forward = (req, res, port, url) => {
    const upstream = http.request(
      {
        host: '127.0.0.1',
        port,
        method: req.method,
        path: url,
        agent,
        headers: {
          ...req.headers,
          'x-real-ip': req.socket.remoteAddress,
          'x-forwarded-for': [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', '),
          // a tunnel in front (PUBLIC_URL) says https
          'x-forwarded-proto': req.headers['x-forwarded-proto'] || 'http',
        },
      },
      (answer) => {
        if (
          req.method === 'POST' &&
          /^\/api\/integrations\/(social-connect\/|(public\/)?provider\/[^/]+\/connect)/.test(req.url) &&
          answer.statusCode < 300 &&
          // the app's own window moves on by itself
          !/Electron/.test(req.headers['user-agent'])
        ) {
          answer.once('end', onConnected);
        }
        res.writeHead(answer.statusCode, answer.statusMessage, answer.rawHeaders);
        answer.pipe(res);
        answer.on('error', () => res.destroy());
      }
    );
    upstream.on('error', () => {
      if (res.headersSent) {
        return res.destroy();
      }
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Postiz đang khởi động lại, hãy thử lại sau vài giây.');
    });
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
  };

  const server = http.createServer((req, res) => {
    // Another website can point its own domain at 127.0.0.1 (DNS rebinding)
    if (!hosts.includes(req.headers.host)) {
      return res.writeHead(421).end();
    }
    let pathname;
    try {
      pathname = decodeURIComponent(req.url.split('?')[0]);
    } catch {
      return res.writeHead(400).end();
    }

    if (pathname.startsWith('/__desktop/open/')) {
      const token = pathname.slice('/__desktop/open/'.length);
      const handoff = handoffs.get(token);
      handoffs.delete(token);
      if (!handoff || handoff.expires < Date.now()) {
        return res.writeHead(410, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Liên kết đã hết hạn.');
      }
      return res
        .writeHead(302, {
          'Set-Cookie': handoff.cookies,
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
          Location: handoff.target,
        })
        .end();
    }
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return forward(req, res, ports.backend, req.url.slice('/api'.length) || '/');
    }
    if (pathname.startsWith('/uploads/')) {
      return sendUpload(req, res, pathname);
    }
    return forward(req, res, ports.frontend, req.url);
  });
  // AI answers and video uploads take long
  server.requestTimeout = 0;

  return {
    listen: (port) =>
      new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', resolve);
      }),
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
        agent.destroy();
      }),
    // cookies: ready-made Set-Cookie values
    handoff: (target, cookies) => {
      const token = crypto.randomBytes(24).toString('hex');
      handoffs.set(token, { target, cookies, expires: Date.now() + 60_000 });
      return `/__desktop/open/${token}`;
    },
  };
};

module.exports = { createGateway };
