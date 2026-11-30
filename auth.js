'use strict';

const $ = (id) => document.getElementById(id);

function toast(message, type = '') {
  const el = document.createElement('div');
  el.className = `toast show ${type}`;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3500);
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

const loginForm = $('loginFormPage');
if (loginForm) {
  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      await api('/api/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: $('loginIdentifier').value,
          password: $('loginPassword').value,
        }),
      });
      toast('Bem-vindo de volta!', 'success');
      setTimeout(() => { window.location.href = '/area.html'; }, 500);
    } catch (err) { toast(err.message, 'error'); }
    finally { btn.disabled = false; }
  };
}

const registerForm = $('registerFormPage');
if (registerForm) {
  registerForm.onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      await api('/api/register', {
        method: 'POST',
        body: JSON.stringify({
          username: $('regUsername').value,
          email: $('regEmail').value,
          password: $('regPassword').value,
        }),
      });
      toast('Conta criada! Configure sua loja.', 'success');
      setTimeout(() => { window.location.href = '/area.html'; }, 500);
    } catch (err) { toast(err.message, 'error'); }
    finally { btn.disabled = false; }
  };
}

if ($('btnGoogle')) $('btnGoogle').onclick = () => toast('Login com Google em breve.');
if ($('btnMicrosoft')) $('btnMicrosoft').onclick = () => toast('Login com Microsoft em breve.');
