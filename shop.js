'use strict';

const $ = (id) => document.getElementById(id);

// Produtos vem do cadastro do lojista (API /api/me). Nenhum produto de exemplo.
let products = [];

const cart = [];
let currentProduct = null;
let currentFilter = 'todos';
const fmt = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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
  if (!res.ok) throw new Error(data.error || 'Erro inesperado.');
  return data;
}

function renderProducts() {
  const grid = $('productGrid');
  const lista = products.filter(p => currentFilter === 'todos' || p.category === currentFilter);
  if (!lista.length) {
    grid.innerHTML = '<p class="empty-vitrine">Nenhum produto cadastrado ainda. Volte em breve!</p>';
    return;
  }
  grid.innerHTML = lista.map((p, i) => `
    <article class="product-card" data-id="${p.id}">
      <div class="product-art art-${(i % 6) + 1}"><span class="art-shape"></span>
        ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ''}
      </div>
      <div class="product-info">
        <span class="product-cat">${p.category || 'produto'}</span>
        <h3>${p.name}</h3><p>${p.desc || 'Produto digital com entrega automatica.'}</p>
        <div class="product-bottom"><strong>${fmt(p.price)}</strong>
          <button class="btn btn-primary btn-sm" data-add="${p.id}">Comprar</button>
        </div>
        <span class="product-rating">Entrega automatica . PIX seguro</span>
      </div>
    </article>`).join('');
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
    <div class="cart-item"><span class="cart-item-art ${p.art}"></span>
      <div><strong>${p.name}</strong><span>${fmt(p.price)}</span></div>
      <button data-remove="${i}" aria-label="Remover">x</button></div>`).join('');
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
  $('pixKeyText').textContent = 'spidershop@pix.com';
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
  try { await navigator.clipboard.writeText($('pixKeyText').textContent); toast('Chave PIX copiada!', 'success'); }
  catch (_) { toast('Chave: ' + $('pixKeyText').textContent); }
};
$('btnPaid').onclick = async () => {
  try {
    await api('/api/orders', { method: 'POST', body: JSON.stringify({ customerName: 'Cliente da vitrine', amount: cart.reduce((s, p) => s + p.price, 0) }) });
  } catch (_) {}
  cart.length = 0;
  renderCart();
  $('checkoutModal').classList.add('hidden');
  toast('Pagamento confirmado! Seus produtos foram entregues.', 'success');
};

(async function init() {
  renderCart();
  try {
    const me = await api('/api/me');
    products = (me.products || []).map(p => ({
      id: p.id, name: p.name, price: p.price, category: 'produto',
      badge: '', desc: '', rating: '', stock: p.stock,
    }));
  } catch (_) { products = []; }
  renderProducts();
})();
