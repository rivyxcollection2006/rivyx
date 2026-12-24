const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PRICE = 3000, DELIVERY = 400;
const PAGE = [path.join(__dirname, 'public', 'index.html'), path.join(__dirname, 'index.html')].find(p => fs.existsSync(p));
const ADMIN = path.join(__dirname, 'admin.html');
const ORDERS = path.join(__dirname, 'orders.json');
const REQUIRED = ['cardType', 'cardPhone', 'name', 'phone', 'email', 'address', 'city', 'district', 'zip'];
const PASSWORD = process.env.ADMIN_PASSWORD || '';

const load = () => fs.existsSync(ORDERS) ? JSON.parse(fs.readFileSync(ORDERS, 'utf8')) : [];
const save = orders => fs.writeFileSync(ORDERS, JSON.stringify(orders, null, 2));
const hash = text => crypto.createHash('sha256').update(text).digest();

function send(res, code, body, type = 'application/json', extra = {}) {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
  res.end(body);
}
function allowed(req) {
  const [kind, value = ''] = (req.headers.authorization || '').split(' ');
  if (!PASSWORD || kind !== 'Basic') return false;
  const given = Buffer.from(value, 'base64').toString('utf8');
  return crypto.timingSafeEqual(hash(given), hash('admin:' + PASSWORD));
}
function readJson(req, res, handle) {
  let body = '';
  req.setEncoding('utf8');
  req.on('data', c => { body += c; if (body.length > 2000000) req.destroy(); });
  req.on('end', () => {
    try { handle(JSON.parse(body)); } catch (e) { send(res, 400, '{}'); }
  });
}

http.createServer((req, res) => {
  const url = req.url.split('?')[0];

  if (url === '/admin' || url.startsWith('/admin/')) {
    if (!allowed(req)) return send(res, 401, 'Password needed', 'text/plain', { 'WWW-Authenticate': 'Basic realm="Rivyx", charset="UTF-8"' });
    if (req.method === 'GET' && url === '/admin') return send(res, 200, fs.readFileSync(ADMIN), 'text/html');
    if (req.method === 'GET' && url === '/admin/orders') return send(res, 200, JSON.stringify(load()));
    if (req.method === 'POST' && url === '/admin/paid' && req.headers['content-type'] === 'application/json') {
      return readJson(req, res, data => {
        const orders = load();
        const order = orders.find(o => o.id === data.id);
        if (!order) return send(res, 404, '{}');
        order.status = data.paid ? 'paid' : 'unpaid';
        save(orders);
        send(res, 200, '{}');
      });
    }
    return send(res, 404, '{}');
  }

  if (req.method === 'GET' && url === '/') return send(res, 200, fs.readFileSync(PAGE), 'text/html');

  if (req.method === 'POST' && url === '/order') {
    return readJson(req, res, data => {
      const needed = REQUIRED.concat(data.cardType === 'business' ? 'business' : 'cardName');
      if (needed.some(k => !String(data[k] || '').trim())) return send(res, 400, '{}');
      const orders = load();
      const order = { ...data, id: 'RX' + Date.now(), date: new Date().toISOString(), total: PRICE + DELIVERY, status: 'unpaid' };
      orders.push(order);
      save(orders);
      send(res, 200, JSON.stringify({ id: order.id }));
    });
  }
  send(res, 404, 'Not found', 'text/plain');
}).listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('Rivyx is running'));
