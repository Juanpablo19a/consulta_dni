const http = require('http');
const fs = require('fs');
const path = require('path');

function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnv(path.join(__dirname, '.env'));

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = process.env.APISPERU_TOKEN;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function handleApiProxy(res, type, value) {
  if (!TOKEN) {
    return sendJson(res, 500, {
      success: false,
      message: 'Token de API no configurado en el servidor.',
    });
  }

  const isDni = type === 'dni';
  const pattern = isDni ? /^\d{8}$/ : /^\d{11}$/;
  if (!pattern.test(value)) {
    return sendJson(res, 400, {
      success: false,
      message: isDni
        ? 'El DNI debe tener exactamente 8 dígitos numéricos.'
        : 'El RUC debe tener exactamente 11 dígitos numéricos.',
    });
  }

  const url = `https://dniruc.apisperu.com/api/v1/${type}/${value}`;
  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: 'application/json',
      },
    });

    const data = await response.json();
    if (!response.ok) {
      return sendJson(res, response.status, {
        success: false,
        message: data.message || 'Error al consultar el servicio externo.',
      });
    }

    return sendJson(res, 200, data);
  } catch (error) {
    return sendJson(res, 502, {
      success: false,
      message: 'No se pudo conectar con el servicio de consultas.',
    });
  }
}

function serveStaticFile(res, reqPath) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const fullPath = path.normalize(path.join(PUBLIC_DIR, safePath));

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Archivo no encontrado');
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = reqUrl.pathname;

  if (req.method === 'GET' && pathname.startsWith('/api/dni/')) {
    const dni = pathname.slice('/api/dni/'.length).trim();
    return handleApiProxy(res, 'dni', dni);
  }

  if (req.method === 'GET' && pathname.startsWith('/api/ruc/')) {
    const ruc = pathname.slice('/api/ruc/'.length).trim();
    return handleApiProxy(res, 'ruc', ruc);
  }

  if (req.method === 'GET') {
    return serveStaticFile(res, pathname);
  }

  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Método no permitido');
});

server.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
