'use strict';

const $ = (id) => document.getElementById(id);

function appendMsg(text, who) {
  const div = document.createElement('div');
  div.className = `msg ${who}`;
  div.textContent = text;
  $('supportMessages').appendChild(div);
  $('supportMessages').scrollTop = $('supportMessages').scrollHeight;
  return div;
}

async function askBot(question) {
  if (!question.trim()) return;
  appendMsg(question, 'user');
  $('supportInput').value = '';
  const typing = appendMsg('Pensando...', 'bot typing');
  try {
    const res = await fetch('/api/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    const data = await res.json();
    typing.remove();
    appendMsg(data.answer, 'bot');
  } catch (_) {
    typing.remove();
    appendMsg('Desculpe, nao consegui responder agora. Tente novamente.', 'bot');
  }
}

$('supportForm').onsubmit = (e) => { e.preventDefault(); askBot($('supportInput').value); };
$('supportQuick').onclick = (e) => { if (e.target.tagName === 'BUTTON') askBot(e.target.textContent); };
