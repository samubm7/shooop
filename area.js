'use strict';

const $ = (id) => document.getElementById(id);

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

const fmt = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function renderDestaques(products) {
  const box = $('areaProducts');
  if (!products.length) {
    box.innerHTML = '<p class="empty">Nenhum produto cadastrado. <a href="/meus-produtos.html">Cadastre o primeiro</a>.</p>';
    return;
  }
  box.innerHTML = products.slice(0, 3).map((p, i) => `
    <a class="area-product" href="/produtos.html">
      <span class="area-product-art art-${(i % 6) + 1}"></span>
      <strong>${escapeHtml(p.name)}</strong>
      <span class="price">${fmt(p.price)}</span>
    </a>
  `).join('');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

(async function init() {
  try {
    const data = await api('/api/me');
    if (data.user) {
      renderDestaques(data.products || []);
      $('userChip').textContent = 'Ola, ' + data.user.username;
      $('headerUser').classList.remove('hidden');
      $('headerActions').classList.add('hidden');
      $('areaName').textContent = data.user.username;
      $('statusLoja').textContent = data.store ? data.store.name : 'Nao criada';
      $('statusLoja').className = data.store ? 'ok' : '';
      $('statusPix').textContent = data.pix?.configured ? 'Configurado' : 'Nao configurado';
      $('statusPix').className = data.pix?.configured ? 'ok' : '';
      $('statusProdutos').textContent = data.products.length + ' cadastrados';
      $('statusProdutos').className = data.products.length ? 'ok' : '';
    } else {
      window.location.href = '/login.html';
    }
  } catch (_) {
    window.location.href = '/login.html';
  }
})();

$('btnLogout').onclick = async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  window.location.href = '/';
};
