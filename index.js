'use strict';

/**
 * Entry point serverless para a Vercel.
 * O Express é exportado como handler; a Vercel cuida do runtime Node.
 */

// Força modo serverless antes de carregar os módulos
process.env.VERCEL = process.env.VERCEL || '1';

const app = require('../server/server');

module.exports = app;
