'use strict';

/**
 * IA de suporte da SpiderShop.
 *
 * Por padrão funciona 100% local com um motor de regras + similaridade,
 * respondendo perguntas básicas sobre a loja, PIX, segurança e cadastro.
 * Se a variável de ambiente OPENAI_API_KEY estiver definida, usa a API
 * da OpenAI para respostas mais naturais.
 */

const BASE_KNOWLEDGE = [
  {
    tags: ['como funciona', 'funciona', 'o que é', 'sobre', 'ajuda'],
    answer:
      'A SpiderShop é uma plataforma de vendas 100% confiável: você cria sua conta, configura sua loja e seu PIX, cadastra produtos e começa a vender. Tudo protegido com criptografia e dados trafegando por conexão segura (HTTPS).',
  },
  {
    tags: ['pix', 'chave pix', 'configurar pix', 'pagamento'],
    answer:
      'Para configurar o PIX: entre na sua conta, vá em "Configurações" e preencha sua chave PIX (CPF, e-mail, telefone ou chave aleatória). A chave é criptografada com AES-256 antes de ser salva e nunca é exibida por completo - mostramos apenas os primeiros e últimos caracteres.',
  },
  {
    tags: ['seguro', 'segurança', 'confiável', 'confiabilidade', 'dados', 'criptografia'],
    answer:
      'Somos 100% confiáveis. Usamos bcrypt para senhas, criptografia AES-256-GCM para dados do PIX, cookies assinados com HMAC contra falsificação, proteção contra força bruta (rate limit) e headers de segurança HTTP. Nunca guardamos senhas em texto puro.',
  },
  {
    tags: ['login', 'entrar', 'senha', 'esqueci', 'cadastrar', 'criar conta', 'registro'],
    answer:
      'Para entrar, use seu nome de usuário ou e-mail e sua senha na área de login. Ainda não tem conta? Clique em "Criar conta" e preencha nome de usuário, e-mail e senha (mínimo de 8 caracteres). Seus dados ficam protegidos.',
  },
  {
    tags: ['loja', 'criar loja', 'minha loja', 'produto', 'vender', 'cadastrar produto'],
    answer:
      'Depois de entrar, acesse o painel e clique em "Criar minha loja": escolha o nome e a descrição. Em seguida configure o PIX e cadastre produtos com nome, preço e estoque. Seu painel mostra os pedidos recebidos.',
  },
  {
    tags: ['pedido', 'venda', 'pedidos', 'acompanhar'],
    answer:
      'No painel você acompanha todos os pedidos com nome do cliente, valor e status (pendente, pago ou cancelado). Os pagamentos são feitos via PIX diretamente para a chave que você configurou.',
  },
  {
    tags: ['preço', 'grátis', 'custo', 'taxa', 'plano'],
    answer:
      'A SpiderShop é gratuita para começar: criar conta, montar a loja e receber via PIX não tem mensalidade. Outras funcionalidades avançadas podem ser adicionadas no futuro.',
  },
  {
    tags: ['contato', 'falar', 'humano', 'suporte'],
    answer:
      'Esta é a assistente virtual da SpiderShop, disponível 24h. Ela responde dúvidas básicas sobre a loja, PIX, segurança e cadastro. Para assuntos específicos da sua conta, use o painel após entrar.',
  },
];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .trim();
}

function localAnswer(question) {
  const q = normalize(question);
  if (!q) {
    return {
      answer:
        'Olá! Sou a assistente da SpiderShop. Posso ajudar com: como funciona a loja, como configurar o PIX, segurança dos dados, login/cadastro e pedidos. O que você quer saber?',
      source: 'local',
    };
  }

  let best = null;
  let bestScore = 0;
  for (const item of BASE_KNOWLEDGE) {
    let score = 0;
    for (const tag of item.tags) {
      const t = normalize(tag);
      if (q.includes(t)) score += t.length;
      // correspondência por palavra
      const words = t.split(/\s+/);
      for (const w of words) {
        if (w.length >= 4 && q.split(/\s+/).includes(w)) score += 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (best && bestScore >= 4) return { answer: best.answer, source: 'local' };

  return {
    answer:
      'Ainda não tenho essa resposta específica, mas posso ajudar com: como funciona a loja, configuração do PIX, segurança, login/cadastro e pedidos. Pode reformular a pergunta?',
    source: 'local',
  };
}

async function askAI(question) {
  if (process.env.OPENAI_API_KEY) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'Você é a assistente de suporte da SpiderShop, uma loja 100% confiável. Responda em português do Brasil, de forma curta, gentil e objetiva. Explique sobre: cadastro/login, criação da loja, configuração de PIX (chave criptografada AES-256), segurança (bcrypt, HMAC, rate limit), pedidos. Nunca invente dados do usuário.',
            },
            { role: 'user', content: String(question).slice(0, 1000) },
          ],
          max_tokens: 250,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { answer: text, source: 'openai' };
      }
    } catch (_) {
      // cai para o modo local
    }
  }
  return localAnswer(question);
}

module.exports = { askAI };
