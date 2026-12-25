'use strict';

// ReyderVizuals account server. Uses only Node.js built-in modules.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '127.0.0.1';
const sessions = new Map();
const attempts = new Map();
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;

fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, '[]', { flag: 'wx' });

function readUsers() {
  try { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); }
  catch { throw new Error('Не удалось прочитать базу аккаунтов.'); }
}
function saveUsers(users) {
  const temp = USERS_FILE + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(users, null, 2), { mode: 0o600 });
  fs.renameSync(temp, USERS_FILE);
}
function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(data));
}
function cookieValue(req, name) {
  const raw = req.headers.cookie || '';
  const part = raw.split(';').map(x => x.trim()).find(x => x.startsWith(name + '='));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : '';
}
function getSession(req) {
  const token = cookieValue(req, 'rv_session');
  if (!token) return null;
  const key = crypto.createHash('sha256').update(token).digest('hex');
  const session = sessions.get(key);
  if (!session) return null;
  if (session.expires < Date.now()) { sessions.delete(key); return null; }
  session.expires = Date.now() + SESSION_TTL;
  return { key, session };
}
function setSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const key = crypto.createHash('sha256').update(token).digest('hex');
  sessions.set(key, { userId, expires: Date.now() + SESSION_TTL });
  res.setHeader('Set-Cookie', `rv_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL / 1000}`);
}
function clearSession(res, key) {
  if (key) sessions.delete(key);
  res.setHeader('Set-Cookie', 'rv_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
}
function rateLimit(req) {
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const item = attempts.get(ip) || { count: 0, reset: now + 10 * 60 * 1000 };
  if (now > item.reset) { item.count = 0; item.reset = now + 10 * 60 * 1000; }
  item.count++;
  attempts.set(ip, item);
  return item.count <= 30;
}
async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10_000) throw new Error('Слишком большой запрос.');
  }
  try { return JSON.parse(body || '{}'); }
  catch { throw new Error('Некорректные данные формы.'); }
}
function publicUser(user) { return { id: user.id, nickname: user.nickname, email: user.email, createdAt: user.createdAt }; }
function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254; }

async function handleApi(req, res, url) {
  if (!rateLimit(req)) return send(res, 429, { error: 'Слишком много попыток. Попробуй позже.' });
  if (req.method === 'GET' && url.pathname === '/api/auth/me') {
    const found = getSession(req);
    if (!found) return send(res, 200, { user: null });
    const user = readUsers().find(x => x.id === found.session.userId);
    if (!user) { clearSession(res, found.key); return send(res, 200, { user: null }); }
    return send(res, 200, { user: publicUser(user) });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Метод не поддерживается.' }, { Allow: 'GET, POST' });
  const body = await readBody(req);
  const users = readUsers();

  if (url.pathname === '/api/auth/register') {
    const nickname = String(body.nickname || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!/^[\p{L}\p{N}_-]{3,20}$/u.test(nickname)) return send(res, 400, { error: 'Никнейм: 3–20 символов, буквы, цифры, _ или -.' });
    if (!validEmail(email)) return send(res, 400, { error: 'Укажи корректный email.' });
    if (password.length < 10 || password.length > 128) return send(res, 400, { error: 'Пароль должен содержать от 10 до 128 символов.' });
    if (users.some(x => x.email === email)) return send(res, 409, { error: 'Этот email уже зарегистрирован. Попробуй войти.' });
    if (users.some(x => x.nickname.toLowerCase() === nickname.toLowerCase())) return send(res, 409, { error: 'Этот никнейм уже занят.' });
    const salt = crypto.randomBytes(16);
    const hash = await scrypt(password, salt, 64);
    const user = { id: crypto.randomUUID(), nickname, email, salt: salt.toString('hex'), passwordHash: hash.toString('hex'), createdAt: new Date().toISOString() };
    users.push(user);
    saveUsers(users);
    setSession(res, user.id);
    return send(res, 201, { user: publicUser(user), message: 'Аккаунт успешно создан!' });
  }

  if (url.pathname === '/api/auth/login') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = users.find(x => x.email === email);
    if (!user) return send(res, 401, { error: 'Неверный email или пароль.' });
    const candidate = await scrypt(password, Buffer.from(user.salt, 'hex'), 64);
    const stored = Buffer.from(user.passwordHash, 'hex');
    if (candidate.length !== stored.length || !crypto.timingSafeEqual(candidate, stored)) return send(res, 401, { error: 'Неверный email или пароль.' });
    setSession(res, user.id);
    return send(res, 200, { user: publicUser(user), message: 'Ты успешно вошёл!' });
  }

  if (url.pathname === '/api/auth/logout') {
    const found = getSession(req);
    clearSession(res, found?.key);
    return send(res, 200, { message: 'Выход выполнен.' });
  }
  return send(res, 404, { error: 'Маршрут не найден.' });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const file = path.resolve(ROOT, '.' + pathname);
    if (!file.startsWith(ROOT + path.sep)) return send(res, 403, { error: 'Доступ запрещён.' });
    const stat = fs.statSync(file);
    if (!stat.isFile()) throw new Error('Not a file');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(file).pipe(res);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') { res.writeHead(404); res.end('Not found'); }
    else if (!res.headersSent) send(res, 400, { error: error.message || 'Ошибка запроса.' });
    else res.destroy();
  }
});
server.listen(PORT, HOST, () => console.log(`ReyderVizuals запущен: http://${HOST}:${PORT}`));
