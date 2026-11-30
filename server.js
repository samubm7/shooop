'use strict';

const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = require('./db');
const { sign, unsign, encrypt, decrypt, maskPix } = require('./security');
const { askAI } = require('./support-ia');

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';

/* ------------------------- Segurança HTTP ------------------------- */
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: isProd
      ? undefined
      : {
          useDefaults: true,
          directives: {
            'default-src': ["'self'", "'unsafe-inline'"],
            'script-src': ["'self'", "'unsafe-inline'"],
            'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            'font-src': ["'self'", 'https://fonts.gstatic.com'],
            'img-src': ["'self'", 'data:'],
          },
        },
  })
);
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());

// Proteção contra força bruta / abuso
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas requisições. Tente novamente em instantes.' },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Aguarde 15 minutos e tente novamente.' },
});
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas mensagens. Aguarde um momento.' },
});
app.use('/api/', apiLimiter);

/* ------------------------- Sessão ------------------------- */
function setSession(res, userId) {
  res.cookie('spider_session', sign(userId), {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
  });
}

function currentUser(req) {
  const id = unsign(req.cookies.spider_session);
  if (!id) return null;
  return db.prepare('SELECT id, username, email, created_at FROM users WHERE id = ?').get(id) || null;
}

function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Você precisa entrar na sua conta.' });
  req.user = user;
  next();
}

/* ------------------------- API: Autenticação ------------------------- */
app.post('/api/register', authLimiter, (req, res) => {
  const { username, email, password } = req.body || {};
  const u = String(username || '').trim();
  const e = String(email || '').trim().toLowerCase();
  const p = String(password || '');

  if (u.length < 3 || u.length > 30 || !/^[a-zA-Z0-9_.-]+$/.test(u))
    return res.status(400).json({ error: 'Nome de usuário inválido (3-30 caracteres, sem espaços).' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 254)
    return res.status(400).json({ error: 'E-mail inválido.' });
  if (p.length < 8)
    return res.status(400).json({ error: 'A senha precisa ter pelo menos 8 caracteres.' });

  const exists = db
    .prepare('SELECT 1 FROM users WHERE username = ? OR email = ?')
    .get(u, e);
  if (exists) return res.status(409).json({ error: 'Usuário ou e-mail já cadastrado.' });

  const hash = bcrypt.hashSync(p, 12);
  const info = db
    .prepare('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)')
    .run(u, e, hash);

  setSession(res, info.lastInsertRowid);
  res.status(201).json({
    ok: true,
    user: { id: info.lastInsertRowid, username: u, email: e },
  });
});

app.post('/api/login', authLimiter, (req, res) => {
  const { identifier, password } = req.body || {};
  const id = String(identifier || '').trim().toLowerCase();
  const p = String(password || '');
  if (!id || !p) return res.status(400).json({ error: 'Preencha usuário/e-mail e senha.' });

  const user = db
    .prepare('SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ?')
    .get(id, id);

  // Sempre executa o bcrypt para evitar timing attack que revela usuários existentes
  const dummyHash = '$2a$12$C6UzMDM.H6dfI/f/IKcEe.Ob8GZ7XQmFnFmqSbUgR4mXFdHgRDBFK';
  const valid = bcrypt.compareSync(p, user ? user.password_hash : dummyHash);
  if (!user || !valid)
    return res.status(401).json({ error: 'Usuário/e-mail ou senha incorretos.' });

  setSession(res, user.id);
  res.json({
    ok: true,
    user: { id: user.id, username: user.username, email: user.email },
  });
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('spider_session');
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const user = currentUser(req);
  if (!user) return res.json({ user: null });
  const store = db
    .prepare('SELECT id, name, description, created_at FROM stores WHERE user_id = ?')
    .get(user.id) || null;
  const pix = db
    .prepare('SELECT pix_key_encrypted, pix_key_type, merchant_name, updated_at FROM pix_settings WHERE user_id = ?')
    .get(user.id) || null;
  res.json({
    user,
    store,
    pix: pix
      ? {
          maskedKey: maskPix(decrypt(pix.pix_key_encrypted)),
          type: pix.pix_key_type,
          merchantName: pix.merchant_name,
          updatedAt: pix.updated_at,
          configured: true,
        }
      : { configured: false },
    products: db
      .prepare('SELECT id, name, price, stock FROM products WHERE user_id = ? ORDER BY id DESC')
      .all(user.id),
    orders: db
      .prepare('SELECT id, customer_name, amount, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC')
      .all(user.id),
  });
});

/* ------------------------- API: Loja ------------------------- */
app.post('/api/store', requireAuth, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim();
  if (name.length < 2 || name.length > 60)
    return res.status(400).json({ error: 'Nome da loja deve ter entre 2 e 60 caracteres.' });
  if (description.length > 300)
    return res.status(400).json({ error: 'Descrição muito longa (máx. 300 caracteres).' });

  db.prepare(
    `INSERT INTO stores (user_id, name, description) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET name = excluded.name, description = excluded.description`
  ).run(req.user.id, name, description);

  res.json({ ok: true, store: { name, description } });
});

/* ------------------------- API: PIX (criptografado) ------------------------- */
app.post('/api/pix', requireAuth, (req, res) => {
  const pixKey = String(req.body?.pixKey || '').trim();
  const type = String(req.body?.type || '').trim();
  const merchantName = String(req.body?.merchantName || '').trim();
  const allowedTypes = ['cpf', 'email', 'telefone', 'aleatoria'];

  if (!allowedTypes.includes(type))
    return res.status(400).json({ error: 'Tipo de chave PIX inválido.' });
  if (pixKey.length < 5 || pixKey.length > 200)
    return res.status(400).json({ error: 'Chave PIX inválida.' });
  if (merchantName.length > 80)
    return res.status(400).json({ error: 'Nome do comerciante muito longo.' });

  // Validação básica do formato da chave
  if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pixKey))
    return res.status(400).json({ error: 'Chave PIX do tipo e-mail inválida.' });
  if (type === 'cpf' && !/^\d{11}$/.test(pixKey.replace(/\D/g, '')))
    return res.status(400).json({ error: 'CPF deve ter 11 dígitos.' });
  if (type === 'telefone' && pixKey.replace(/\D/g, '').length < 10)
    return res.status(400).json({ error: 'Telefone inválido.' });

  const encrypted = encrypt(pixKey);
  db.prepare(
    `INSERT INTO pix_settings (user_id, pix_key_encrypted, pix_key_type, merchant_name, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       pix_key_encrypted = excluded.pix_key_encrypted,
       pix_key_type = excluded.pix_key_type,
       merchant_name = excluded.merchant_name,
       updated_at = datetime('now')`
  ).run(req.user.id, encrypted, type, merchantName);

  res.json({
    ok: true,
    pix: {
      maskedKey: maskPix(pixKey),
      type,
      merchantName,
      configured: true,
    },
  });
});

/* ------------------------- API: Produtos e Pedidos ------------------------- */
app.post('/api/products', requireAuth, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const price = Number(req.body?.price);
  const stock = Number(req.body?.stock || 0);
  if (name.length < 2 || name.length > 80)
    return res.status(400).json({ error: 'Nome do produto inválido.' });
  if (!Number.isFinite(price) || price <= 0 || price > 1000000)
    return res.status(400).json({ error: 'Preço inválido.' });
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000)
    return res.status(400).json({ error: 'Estoque inválido.' });

  const info = db
    .prepare('INSERT INTO products (user_id, name, price, stock) VALUES (?, ?, ?, ?)')
    .run(req.user.id, name, price, stock);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

app.delete('/api/products/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const info = db
    .prepare('DELETE FROM products WHERE id = ? AND user_id = ?')
    .run(id, req.user.id);
  if (!info.changes) return res.status(404).json({ error: 'Produto não encontrado.' });
  res.json({ ok: true });
});

app.post('/api/orders', requireAuth, (req, res) => {
  const customerName = String(req.body?.customerName || '').trim();
  const amount = Number(req.body?.amount);
  if (customerName.length < 2 || customerName.length > 80)
    return res.status(400).json({ error: 'Nome do cliente inválido.' });
  if (!Number.isFinite(amount) || amount <= 0)
    return res.status(400).json({ error: 'Valor inválido.' });
  const info = db
    .prepare('INSERT INTO orders (user_id, customer_name, amount) VALUES (?, ?, ?)')
    .run(req.user.id, customerName, amount);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

/* ------------------------- API: IA de suporte ------------------------- */
app.post('/api/support', aiLimiter, async (req, res) => {
  const question = String(req.body?.question || '').trim().slice(0, 1000);
  if (!question) return res.status(400).json({ error: 'Digite sua pergunta.' });
  const result = await askAI(question);
  res.json(result);
});

/* ------------------------- Arquivos estáticos ------------------------- */
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Inicializa o banco antes de aceitar requisições.
// Na Vercel o app é exportado como handler (sem listen).
const IS_SERVERLESS = !!process.env.VERCEL || !!process.env.NOW;

const initPromise = db.init().catch((err) => {
  console.error('ERRO: Falha ao inicializar o banco de dados:', err);
  if (!IS_SERVERLESS) process.exit(1);
});

if (IS_SERVERLESS) {
  app.use(async (req, res, next) => {
    try { await initPromise; next(); }
    catch (_) { res.status(500).json({ error: 'Banco indisponivel' }); }
  });
  module.exports = app;
} else {
  initPromise.then(() => {
    app.listen(PORT, () => {
      console.log(`SpiderShop rodando em http://localhost:${PORT}`);
    });
  });
}
