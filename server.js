'use strict';
// Raiz de composição: cria os componentes, liga-os pelos portos internos e arranca o servidor HTTP.
const http = require('node:http');
const { Repository } = require('./repository');
const { ConfigurationManager } = require('./configurationManager');
const { ExecutionManager } = require('./executionManager');
const { Evaluator } = require('./evaluator');
const { ValidationAnalyticsEngine } = require('./validationAnalyticsEngine');
const { createApp } = require('./app');

function criarAplicacao({ publicUrl } = {}) {
  const repository = new Repository();
  const evaluator = new Evaluator(repository);
  return createApp({
    configurationManager: new ConfigurationManager(repository),
    executionManager: new ExecutionManager(repository),
    analyticsEngine: new ValidationAnalyticsEngine({ repository, evaluator }),
    publicUrl,
  });
}

if (require.main === module) {
  const porta = Number(process.env.PORT) || 3000;
  http.createServer(criarAplicacao({ publicUrl: process.env.PUBLIC_URL })).listen(porta, '0.0.0.0', () => {
    console.log(`AP TriUrgHosp a ouvir na porta ${porta}`);
  });
}

module.exports = { criarAplicacao };
