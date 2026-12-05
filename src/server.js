'use strict';
// Raiz de composição: cria os componentes, liga-os pelos portos internos e arranca o servidor HTTP.
const http = require('node:http');
const crypto = require('node:crypto');
const { Repository } = require('./components/repository');
const { ConfigurationManager } = require('./components/configurationManager');
const { ExecutionManager } = require('./components/executionManager');
const { Evaluator } = require('./components/evaluator');
const { ValidationAnalyticsEngine } = require('./components/validationAnalyticsEngine');
const { createApp } = require('./http/app');

function criarAplicacao({ segredoRelatorio, publicUrl } = {}) {
  const repository = new Repository();
  const evaluator = new Evaluator(repository);
  return createApp({
    configurationManager: new ConfigurationManager(repository),
    executionManager: new ExecutionManager(repository),
    analyticsEngine: new ValidationAnalyticsEngine({ repository, evaluator, segredoRelatorio }),
    segredoRelatorio,
    publicUrl,
  });
}

if (require.main === module) {
  let segredo = process.env.REPORT_SECRET;
  if (!segredo) {
    segredo = crypto.randomBytes(24).toString('hex');
    console.warn('REPORT_SECRET não definido: segredo aleatório (os URL de relatório deixam de funcionar ao reiniciar).');
  }
  const porta = Number(process.env.PORT) || 3000;
  http.createServer(criarAplicacao({ segredoRelatorio: segredo, publicUrl: process.env.PUBLIC_URL })).listen(porta, '0.0.0.0', () => {
    console.log(`AP TriUrgHosp a ouvir na porta ${porta}`);
  });
}

module.exports = { criarAplicacao };
