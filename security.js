'use strict';

const crypto = require('crypto');

/**
 * Segurança da SpiderShop.
 *
 * Em produção, TODAS estas chaves devem vir de variáveis de ambiente
 * (nunca ficar no código). Aqui geramos uma chave local persistida em
 * `.secret-key` apenas para que a aplicação funcione out-of-the-box.
 */
const fs = require('fs');
const path = require('path');

function loadOrCreateSecret() {
  if (process.env.SPIDERSHOP_SECRET) return process.env.SPIDERSHOP_SECRET;
  const secretFile = path.join(__dirname, '..', '.secret-key');
  try {
    return fs.readFileSync(secretFile, 'utf8').trim();
  } catch (_) {
    const secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, secret, { mode: 0o600 });
    return secret;
  }
}

const SECRET = loadOrCreateSecret();
const KEY = crypto.createHash('sha256').update(SECRET).digest(); // 32 bytes -> AES-256

/** Assina um valor (ex.: id de usuário) com HMAC-SHA256. */
function sign(value) {
  const data = String(value);
  const mac = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  return `${data}.${mac}`;
}

/** Verifica a assinatura. Retorna o valor original ou null se inválido. */
function unsign(signed) {
  if (typeof signed !== 'string') return null;
  const idx = signed.lastIndexOf('.');
  if (idx === -1) return null;
  const data = signed.slice(0, idx);
  const mac = signed.slice(idx + 1);
  const expected = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return data;
}

/**
 * Criptografa dados sensíveis (chave PIX etc.) com AES-256-GCM.
 * O resultado é um string "iv:tag:ciphertext" em base64url.
 */
function encrypt(plaintext) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plaintext), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join(':');
}

/** Descriptografa dados cifrados por encrypt(). */
function decrypt(payload) {
  try {
    const [ivB64, tagB64, dataB64] = String(payload).split(':');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      KEY,
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch (_) {
    return null;
  }
}

/** Mascara uma chave PIX para exibição segura (nunca mostramos o valor completo). */
function maskPix(value) {
  const v = String(value || '');
  if (v.length <= 8) return '*'.repeat(v.length);
  return `${v.slice(0, 4)}${'*'.repeat(Math.min(v.length - 8, 12))}${v.slice(-4)}`;
}

module.exports = { sign, unsign, encrypt, decrypt, maskPix, SECRET };
