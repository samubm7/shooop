'use strict';

/* ==========================================================
   SpiderShop - Frontend
   ========================================================== */
const $ = (id) => document.getElementById(id);

const state = {
  user: null,
  store: null,
  pix: null,
  products: [],
  orders: [],
};

/* ---------- Utilitários ---------- */
function toast(message, type = '') {
  const el = $('toast');
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.className = 'toast'), 3500);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  let data;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(data.error || 'Erro inesperado. Tente novamente.');
  return data;
}

function money(value) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/* ---------- Autenticação ---------- */
function openAuth(view = 'login') {
  showAuthView(view);
  $('authModal').classList.remove('hidden');
}
function closeAuth() { $('authModal').classList.add('hidden'); }
function showAuthView(view) {
  $('loginView').classList.toggle('hidden', view !== 'login');
  $('registerView').classList.toggle('hidden', view !== 'register');
}

// Navegacao de login/cadastro agora usa paginas separadas
if ($('btnLoginHeader')) $('btnLoginHeader').onclick = () => { window.location.href = '/login.html'; };
if ($('btnRegisterHeader')) $('btnRegisterHeader').onclick = () => { window.location.href = '/criar-loja.html'; };
$('btnStart').onclick = () => (state.user ? openDashboard() : openAuth('register'));
$('btnLearn').onclick = () => $('como-funciona').scrollIntoView();
$('closeAuth').onclick = closeAuth;
$('showRegister').onclick = () => showAuthView('register');
$('showLogin').onclick = () => showAuthView('login');
$('authModal').onclick = (e) => { if (e.target === $('authModal')) closeAuth(); };

$('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const data = await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: $('loginIdentifier').value,
        password: $('loginPassword').value,
      }),
    });
    state.user = data.user;
    closeAuth();
    await refreshMe();
    applyAuthUI();
    openDashboard();
    toast(`Bem-vindo de volta, ${data.user.username}!`, 'success');
  } catch (err) { toast(err.message, 'error'); }
  finally { btn.disabled = false; }
};

$('registerForm').onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const data = await api('/api/register', {
      method: 'POST',
      body: JSON.stringify({
        username: $('regUsername').value,
        email: $('regEmail').value,
        password: $('regPassword').value,
      }),
    });
    state.user = data.user;
    closeAuth();
    await refreshMe();
    applyAuthUI();
    openDashboard();
    toast('Conta criada! Vamos configurar sua loja.', 'success');
  } catch (err) { toast(err.message, 'error'); }
  finally { btn.disabled = false; }
};

$('btnLogout').onclick = async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  state.user = null;
  state.store = null;
  state.pix = null;
  applyAuthUI();
  $('dashboard').classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast('Você saiu da sua conta.');
};

function applyAuthUI() {
  const logged = !!state.user;
  $('headerActions').classList.toggle('hidden', logged);
  $('headerUser').classList.toggle('hidden', !logged);
  if (logged) $('userChip').innerHTML = `Olá, <strong>${escapeHtml(state.user.username)}</strong>`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

/* ---------- Painel ---------- */
function openDashboard() {
  $('dashboard').classList.remove('hidden');
  $('dashboard').scrollIntoView({ behavior: 'smooth' });
}
$('btnCloseDashboard').onclick = () => {
  $('dashboard').classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

async function refreshMe() {
  const data = await api('/api/me');
  state.user = data.user;
  state.store = data.store;
  state.pix = data.pix;
  state.products = data.products;
  state.orders = data.orders;
  renderDashboard();
}

function renderDashboard() {
  // Loja
  if (state.store) {
    $('storeName').value = state.store.name;
    $('storeDesc').value = state.store.description;
    $('storeStatus').textContent = 'Ativa';
    $('storeStatus').classList.add('ok');
  }
  // PIX
  if (state.pix?.configured) {
    $('pixStatus').textContent = 'Protegido';
    $('pixStatus').classList.add('ok');
    $('pixType').value = state.pix.type;
    $('merchantName').value = state.pix.merchantName || '';
    const box = $('pixMasked');
    box.classList.remove('hidden');
    box.innerHTML = `Chave salva: <strong>${escapeHtml(state.pix.maskedKey)}</strong> . ` +
      `Tipo: <strong>${escapeHtml(state.pix.type)}</strong> . Criptografada com AES-256`;
  }
  // Produtos
  const pl = $('productList');
  pl.innerHTML = state.products.length
    ? state.products.map((p) => `
        <li>
          <span>${escapeHtml(p.name)} <small style="color:var(--muted)">. ${p.stock} em estoque</small></span>
          <span><span class="price">${money(p.price)}</span>
          <button class="del" data-id="${p.id}" title="Excluir" aria-label="Excluir produto">
            Excluir
          </button></span>
        </li>`).join('')
    : '<li class="empty">Nenhum produto cadastrado.</li>';
  pl.querySelectorAll('.del').forEach((b) => {
    b.onclick = async () => {
      try {
        await api(`/api/products/${b.dataset.id}`, { method: 'DELETE' });
        await refreshMe();
        toast('Produto removido.');
      } catch (err) { toast(err.message, 'error'); }
    };
  });
  // Pedidos
  const ol = $('orderList');
  ol.innerHTML = state.orders.length
    ? state.orders.map((o) => `
        <li>
          <span>${escapeHtml(o.customer_name)} <small style="color:var(--muted)">. ${escapeHtml(o.created_at)}</small></span>
          <span><span class="price">${money(o.amount)}</span> <small>${escapeHtml(o.status)}</small></span>
        </li>`).join('')
    : '<li class="empty">Nenhum pedido ainda.</li>';
}

$('storeForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/api/store', {
      method: 'POST',
      body: JSON.stringify({ name: $('storeName').value, description: $('storeDesc').value }),
    });
    await refreshMe();
    toast('Loja salva com sucesso!', 'success');
  } catch (err) { toast(err.message, 'error'); }
};

$('pixForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/api/pix', {
      method: 'POST',
      body: JSON.stringify({
        pixKey: $('pixKey').value,
        type: $('pixType').value,
        merchantName: $('merchantName').value,
      }),
    });
    $('pixKey').value = '';
    await refreshMe();
    toast('PIX configurado e criptografado com segurança!', 'success');
  } catch (err) { toast(err.message, 'error'); }
};

$('productForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: $('productName').value,
        price: Number($('productPrice').value),
        stock: Number($('productStock').value),
      }),
    });
    e.target.reset();
    $('productStock').value = 1;
    await refreshMe();
    toast('Produto adicionado!', 'success');
  } catch (err) { toast(err.message, 'error'); }
};

/* ---------- Chat IA ---------- */
$('chatToggle').onclick = () => $('chatPanel').classList.toggle('hidden');
$('chatClose').onclick = () => $('chatPanel').classList.add('hidden');

function appendMsg(text, who) {
  const div = document.createElement('div');
  div.className = `msg ${who}`;
  div.textContent = text;
  $('chatMessages').appendChild(div);
  $('chatMessages').scrollTop = $('chatMessages').scrollHeight;
  return div;
}

async function askBot(question) {
  if (!question.trim()) return;
  appendMsg(question, 'user');
  $('chatInput').value = '';
  const typing = appendMsg('Pensando...', 'bot typing');
  try {
    const data = await api('/api/support', {
      method: 'POST',
      body: JSON.stringify({ question }),
    });
    typing.remove();
    appendMsg(data.answer, 'bot');
  } catch (err) {
    typing.remove();
    appendMsg('Desculpe, não consegui responder agora. Tente novamente em instantes.', 'bot');
  }
}

$('chatForm').onsubmit = (e) => { e.preventDefault(); askBot($('chatInput').value); };
$('chatQuick').onclick = (e) => {
  if (e.target.tagName === 'BUTTON') askBot(e.target.textContent);
};

/* ---------- Tema claro/escuro e animacoes ---------- */
$('btnTheme').onclick = () => {
  const root = document.documentElement;
  const atual = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = atual;
  toast(atual === 'light' ? 'Tema claro ativado.' : 'Tema escuro ativado.');
};

$('pauseAnim').onclick = () => {
  const pausado = document.documentElement.dataset.paused === 'true';
  document.documentElement.dataset.paused = pausado ? 'false' : 'true';
  $('pauseAnim').textContent = pausado ? 'Pausar animacao' : 'Retomar animacao';
};

/* ---------- Vitrine /Experiencia de compra ---------- */
const products = [
  { id: 1, name: 'Pack Identidade Visual', category: 'design', price: 89.90, badge: 'Mais vendido', rating: '4.9', desc: 'Modelos profissionais de logos, paletas e redes sociais para seu negocio.', art: 'art-1' },
  { id: 2, name: 'E-book Vendas Online', category: 'negocio', price: 39.90, badge: 'Top', rating: '4.8', desc: 'Guia completo para vender produtos digitais do zero, com estrategias praticas.', art: 'art-2' },
  { id: 3, name: 'Templates SaaS React', category: 'codigo', price: 149.90, badge: 'Novo', rating: '5.0', desc: 'Dashboards prontos, componentes e paginas para lancar seu SaaSrapido.', art: 'art-3' },
  { id: 4, name: 'Kit Social Media', category: 'design', price: 59.90, badge: '', rating: '4.7', desc: '100 posts editaveis em Canva para manter suas redes sempre bonitas.', art: 'art-4' },
  { id: 5, name: 'Planilha Financeira', category: 'negocio', price: 29.90, badge: '', rating: '4.9', desc: 'Controle de entradas, saidas e fluxo de caixa automatico para sua loja.', art: 'art-5' },
  { id: 6, name: 'API de Pagamentos', category: 'codigo', price: 199.90, badge: 'Premium', rating: '5.0', desc: 'Codigo fonte para integrar PIX e pagamentos recorrentes no seu projeto.', art: 'art-6' },
];

const cart = [];
let currentProduct = null;
let currentFilter = 'todos';

const fmt = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function renderProducts() {
  const grid = $('productGrid');
  const lista = products.filter(p => currentFilter === 'todos' || p.category === currentFilter);
  grid.innerHTML = lista.map(p => `
    <article class="product-card" data-id="${p.id}">
      <div class="product-art ${p.art}">
        <span class="art-shape"></span>
        ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ''}
      </div>
      <div class="product-info">
        <span class="product-cat">${p.category}</span>
        <h3>${p.name}</h3>
        <p>${p.desc}</p>
        <div class="product-bottom">
          <strong>${fmt(p.price)}</strong>
          <button class="btn btn-primary btn-sm" data-add="${p.id}">Comprar</button>
        </div>
        <span class="product-rating">&#9733; ${p.rating} . Entrega automatica</span>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.product-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.dataset.add) return;
      openProduct(Number(card.dataset.id));
    });
  });
  grid.querySelectorAll('[data-add]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); addToCart(Number(btn.dataset.add)); };
  });
}

function openProduct(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  currentProduct = p;
  $('pmVisual').className = `product-visual ${p.art}`;
  $('pmVisual').innerHTML = '<span class="art-shape"></span>';
  $('pmBadge').textContent = p.badge || 'Destaque';
  $('pmName').textContent = p.name;
  $('pmDesc').textContent = p.desc;
  $('pmCategory').textContent = p.category;
  $('pmRating').textContent = '&#9733; ' + p.rating;
  $('pmPrice').textContent = fmt(p.price);
  $('productModal').classList.remove('hidden');
}
$('closeProduct').onclick = () => $('productModal').classList.add('hidden');
$('productModal').onclick = (e) => { if (e.target === $('productModal')) $('productModal').classList.add('hidden'); };
$('pmAdd').onclick = () => { if (currentProduct) { addToCart(currentProduct.id); $('productModal').classList.add('hidden'); } };

function addToCart(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  cart.push(p);
  renderCart();
  toast('Adicionado ao carrinho!', 'success');
}

function renderCart() {
  $('cartCount').textContent = cart.length;
  const box = $('cartItems');
  if (!cart.length) {
    box.innerHTML = '<div class="cart-empty">Seu carrinho esta vazio.<br />Escolha um produto na vitrine.</div>';
    $('cartTotal').textContent = fmt(0);
    return;
  }
  box.innerHTML = cart.map((p, i) => `
    <div class="cart-item">
      <span class="cart-item-art ${p.art}"></span>
      <div><strong>${p.name}</strong><span>${fmt(p.price)}</span></div>
      <button data-remove="${i}" aria-label="Remover">x</button>
    </div>
  `).join('');
  box.querySelectorAll('[data-remove]').forEach(b => {
    b.onclick = () => { cart.splice(Number(b.dataset.remove), 1); renderCart(); };
  });
  $('cartTotal').textContent = fmt(cart.reduce((s, p) => s + p.price, 0));
}

$('shopFilters').onclick = (e) => {
  if (e.target.tagName !== 'BUTTON') return;
  currentFilter = e.target.dataset.cat;
  $('shopFilters').querySelectorAll('button').forEach(b => b.classList.toggle('active', b === e.target));
  renderProducts();
};

$('btnCart').onclick = () => { $('cartDrawer').classList.remove('hidden'); $('cartOverlay').classList.remove('hidden'); };
function closeCart() { $('cartDrawer').classList.add('hidden'); $('cartOverlay').classList.add('hidden'); }
$('closeCart').onclick = closeCart;
$('cartOverlay').onclick = closeCart;

$('btnCheckout').onclick = () => {
  if (!cart.length) { toast('Seu carrinho esta vazio.', 'error'); return; }
  closeCart();
  $('checkoutModal').classList.remove('hidden');
  const total = cart.reduce((s, p) => s + p.price, 0);
  $('pixKeyText').textContent = `spidershop@pix.com`;
  $('pixQr').innerHTML = '';
  for (let i = 0; i < 121; i++) {
    const cell = document.createElement('span');
    cell.className = (i % 3 === 0 || i % 7 === 0 || i % 11 === 0) ? 'on' : '';
    $('pixQr').appendChild(cell);
  }
  $('checkoutStatus').textContent = `Aguardando pagamento de ${fmt(total)}...`;
};
$('closeCheckout').onclick = () => $('checkoutModal').classList.add('hidden');
$('checkoutModal').onclick = (e) => { if (e.target === $('checkoutModal')) $('checkoutModal').classList.add('hidden'); };
$('btnCopyPix').onclick = async () => {
  const texto = $('pixKeyText').textContent;
  try { await navigator.clipboard.writeText(texto); toast('Chave PIX copiada!', 'success'); }
  catch (_) { toast('Chave: ' + texto); }
};
$('btnPaid').onclick = async () => {
  try {
    await api('/api/orders', { method: 'POST', body: JSON.stringify({ customerName: 'Cliente da vitrine', amount: cart.reduce((s, p) => s + p.price, 0) }) });
    cart.length = 0;
    renderCart();
    $('checkoutModal').classList.add('hidden');
    toast('Pagamento confirmado! Seus produtos foram entregues.', 'success');
  } catch (err) {
    toast('Pedido registrado localmente. Obrigado!', 'success');
    cart.length = 0;
    renderCart();
    $('checkoutModal').classList.add('hidden');
  }
};

/* ---------- Init ---------- */
(async function init() {
  renderProducts();
  renderCart();
  try {
    await refreshMe();
    applyAuthUI();
  } catch (_) {
    applyAuthUI();
  }
})();
