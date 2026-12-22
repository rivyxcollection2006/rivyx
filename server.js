const http = require('http');
const fs = require('fs');
const path = require('path');

const PRICE = 3000, DELIVERY = 400;
const PAGE = [path.join(__dirname, 'public', 'index.html'), path.join(__dirname, 'index.html')].find(p => fs.existsSync(p));
const ORDERS = path.join(__dirname, 'orders.json');
const REQUIRED = ['name', 'phone', 'email', 'address', 'cardName', 'cardPhone'];

http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(PAGE));
  }
  if (req.method === 'POST' && req.url === '/order') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', c => { body += c; if (body.length > 20000) req.destroy(); });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        if (REQUIRED.some(k => !String(data[k] || '').trim())) throw new Error('missing');
        const orders = fs.existsSync(ORDERS) ? JSON.parse(fs.readFileSync(ORDERS, 'utf8')) : [];
        const order = { ...data, id: 'RX' + Date.now(), total: PRICE + DELIVERY, status: 'unpaid' };
        orders.push(order);
        fs.writeFileSync(ORDERS, JSON.stringify(orders, null, 2));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: order.id }));
      } catch (e) {
        res.writeHead(400);
        res.end();
      }
    });
    return;
  }
  res.writeHead(404);
  res.end('Not found');
}).listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('Rivyx is running'));
