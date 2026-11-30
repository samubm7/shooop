'use strict';
// Teste rápido de integração da API SpiderShop
const BASE = 'http://localhost:3000';
let cookie = '';

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  const data = await res.json();
  console.log(method, path, '->', res.status, JSON.stringify(data).slice(0, 200));
  if (!res.ok) throw new Error(`${method} ${path} falhou: ${data.error}`);
  return data;
}

(async () => {
  const uname = 'teste_' + Date.now();
  await call('POST', '/api/register', {
    username: uname,
    email: `${uname}@teste.com`,
    password: 'senhaSegura123',
  });
  await call('POST', '/api/store', { name: 'Loja Teste', description: 'Produtos incríveis' });
  await call('POST', '/api/pix', { pixKey: '12345678909', type: 'cpf', merchantName: 'Loja Teste' });
  await call('POST', '/api/products', { name: 'Teia Mágica', price: 49.9, stock: 10 });
  await call('GET', '/api/me');
  const ia = await call('POST', '/api/support', { question: 'Como funciona a loja?' });
  console.log('IA respondeu:', ia.answer.slice(0, 120));
  await call('POST', '/api/logout');
  console.log('\n Todos os testes passaram!');
})().catch((e) => { console.error('\n', e.message); process.exit(1); });
