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

async function carregar() {
  const data = await api('/api/me');
  if (!data.user) { window.location.href = '/login.html'; return; }
  $('userChip').textContent = 'Ola, ' + data.user.username;
  const lista = $('productListPage');
  $('countProdutos').textContent = data.products.length;
  lista.innerHTML = data.products.length
    ? data.products.map(p => `
        <li>
          <span><strong>${escapeHtml(p.name)}</strong> <small style="color:var(--text-subtle)">${p.stock} em estoque</small></span>
          <span><span class="price">${fmt(p.price)}</span>
            <button class="del" data-id="${p.id}" title="Excluir">x</button></span>
        </li>`).join('')
    : '<li class="empty">Nenhum produto cadastrado.</li>';
  lista.querySelectorAll('.del').forEach(b => {
    b.onclick = async () => {
      try {
        await api('/api/products/' + b.dataset.id, { method: 'DELETE' });
        toast('Produto removido.');
        await carregar();
      } catch (err) { toast(err.message, 'error'); }
    };
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

$('productFormPage').onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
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
    toast('Produto adicionado!', 'success');
    await carregar();
  } catch (err) { toast(err.message, 'error'); }
  finally { btn.disabled = false; }
};

$('btnLogout').onclick = async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  window.location.href = '/';
};

carregar().catch(() => { window.location.href = '/login.html'; });
