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
  const res = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  let data; try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(data.error || 'Erro inesperado.');
  return data;
}

const CHAVE = 'spidershop_banners';
let banners = [];
try { banners = JSON.parse(localStorage.getItem(CHAVE) || '[]'); } catch { banners = []; }

function atualizarPreview() {
  const titulo = $('bannerTitle').value || 'Seu titulo aqui';
  const desc = $('bannerDesc').value || 'Sua descricao aqui';
  const cor = $('bannerColor').value;
  const corTexto = $('bannerTextColor').value;
  const img = $('bannerImage').value.trim();
  const preview = $('bannerPreview');
  preview.style.background = img ? `linear-gradient(90deg, ${cor}dd, ${cor}99), url("${img}") center/cover` : cor;
  preview.style.color = corTexto;
  $('previewTitle').textContent = titulo;
  $('previewDesc').textContent = desc;
}

['bannerTitle', 'bannerDesc', 'bannerImage', 'bannerColor', 'bannerTextColor'].forEach(id => {
  $(id).addEventListener('input', atualizarPreview);
});

$('bannerFile').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => { $('bannerImage').value = ev.target.result.slice(0, 400000); atualizarPreview(); };
  reader.readAsDataURL(file);
};

function salvarLista() {
  localStorage.setItem(CHAVE, JSON.stringify(banners));
  renderLista();
}

function renderLista() {
  const box = $('bannerList');
  if (!banners.length) { box.innerHTML = '<p class="empty">Nenhum banner salvo ainda.</p>'; return; }
  box.innerHTML = banners.map((b, i) => `
    <div class="banner-item">
      <div class="banner-item-thumb" style="background:${b.imagem ? `linear-gradient(90deg, ${b.cor}dd, ${b.cor}99), url('${b.imagem}') center/cover` : b.cor};color:${b.corTexto}">
        <strong>${escapeHtml(b.titulo)}</strong>
      </div>
      <div class="banner-item-info"><span>${escapeHtml(b.desc)}</span></div>
      <button class="del" data-del="${i}" title="Excluir">x</button>
    </div>`).join('');
  box.querySelectorAll('[data-del]').forEach(btn => {
    btn.onclick = () => { banners.splice(Number(btn.dataset.del), 1); salvarLista(); toast('Banner removido.'); };
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

$('btnSaveBanner').onclick = () => {
  banners.push({
    titulo: $('bannerTitle').value,
    desc: $('bannerDesc').value,
    imagem: $('bannerImage').value,
    cor: $('bannerColor').value,
    corTexto: $('bannerTextColor').value,
  });
  salvarLista();
  toast('Banner salvo!', 'success');
};

$('btnResetBanner').onclick = () => {
  $('bannerTitle').value = 'Bem-vindo a minha loja';
  $('bannerDesc').value = 'Produtos digitais com entrega automatica';
  $('bannerImage').value = '';
  $('bannerColor').value = '#e11d2e';
  $('bannerTextColor').value = '#ffffff';
  atualizarPreview();
};

$('btnLogout').onclick = async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  window.location.href = '/';
};

(async function init() {
  try {
    const me = await api('/api/me');
    if (!me.user) { window.location.href = '/login.html'; return; }
    $('userChip').textContent = 'Ola, ' + me.user.username;
  } catch (_) { window.location.href = '/login.html'; }
  atualizarPreview();
  renderLista();
})();
