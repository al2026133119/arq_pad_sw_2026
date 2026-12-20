'use strict';


const http = require('node:http');
const { Repository, ConfigurationManager, ExecutionManager, Evaluator } = require('./componentes');
const { ValidationAnalyticsEngine } = require('./analytics');
const PREFIXO = '/triurghosp';


function createApp({ configurationManager, executionManager, analyticsEngine, publicUrl }) {

  function enviar(res, status, tipo, corpo) {
    res.writeHead(status, { 'Content-Type': `${tipo}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(corpo);
  }

  const json = (res, status, obj) => enviar(res, status, 'application/json', JSON.stringify(obj));
  const html = (res, status, corpo) => enviar(res, status, 'text/html', corpo);
  const texto = (res, status, corpo) => enviar(res, status, 'text/plain', corpo);
  const baseUrl = (req) => (publicUrl ? publicUrl.replace(/\/+$/, '') : `http://${req.headers.host || 'localhost'}`);

  function lerCorpo(req) {
    return new Promise((resolve, reject) => {
      const partes = [];
      req.on('data', (p) => partes.push(p));
      req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
      req.on('error', reject);
    });
  }

  function lerActivityID(bruto) {
    try {
      const id = JSON.parse(bruto).activityID;
      return typeof id === 'string' && id.trim() ? id.trim() : null;
    } catch (_) {
      return null;
    }
  }

  function idDoDeploy(url) {
    const valores = [...url.searchParams.values()];
    return url.searchParams.get('activityID') || (valores.length === 1 ? valores[0] : null);
  }

  function ficheiroRegisto(base) {
    return {
      name: 'Triagem de Urgência Hospitalar (treino de decisão clínica com recurso ao protocolo de Manchester)',
      config_url: `${base}${PREFIXO}/config.html`,
      json_params_url: `${base}${PREFIXO}/json-params`,
      user_url: `${base}${PREFIXO}/deploy`,
      analytics_url: `${base}${PREFIXO}/analytics`,
      analytics_list_url: `${base}${PREFIXO}/list-analytics`,
    };
  }

  async function tratar(req, res) {
    const url = new URL(req.url, 'http://127.0.0.1');
    const caminho = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    const metodo = req.method;
    const base = baseUrl(req);

    if (caminho === '/health' && metodo === 'GET') return texto(res, 200, 'ok');
    if (caminho === `${PREFIXO}/registo.json` && metodo === 'GET') return json(res, 200, ficheiroRegisto(base));

    if (caminho === `${PREFIXO}/config.html` && metodo === 'GET') return html(res, 200, configurationManager.getConfigPage());

    if (caminho === `${PREFIXO}/json-params` && metodo === 'GET') return json(res, 200, configurationManager.getJsonParams());

    if (caminho === `${PREFIXO}/deploy` && metodo === 'GET') {
      const activityID = idDoDeploy(url);
      if (!activityID) return json(res, 400, { error: 'Identificador da instância da atividade em falta.' });
      return texto(res, 200, executionManager.deploy(activityID, base));
    }

    if (caminho === `${PREFIXO}/analytics` && metodo === 'POST') {
      const activityID = lerActivityID(await lerCorpo(req));
      if (!activityID) return json(res, 400, { error: 'Inválido; esperado {"activityID": "..."}.' });
      return json(res, 200, analyticsEngine.getAnalytics(activityID, base));
    }

    if (caminho === `${PREFIXO}/list-analytics` && metodo === 'GET') return json(res, 200, analyticsEngine.listAnalytics());

    if (caminho === `${PREFIXO}/relatorio` && metodo === 'GET') {
      const activityID = url.searchParams.get('activityID');
      const stdID = url.searchParams.get('stdID');
      if (!activityID || !stdID) return json(res, 400, { error: 'Parâmetros activityID e stdID obrigatórios.' });
      const pagina = analyticsEngine.getReportHtml(activityID, stdID);
      return pagina ? html(res, 200, pagina) : json(res, 404, { error: 'Aluno sem dados nesta atividade.' });
    }

    return json(res, 404, { error: 'Não encontrado.' });
  }

  return async function handler(req, res) {
    try {
      await tratar(req, res);
    } catch (err) {
      console.error('Erro:', err);
      if (!res.headersSent) json(res, 500, { error: 'Erro.' });
    }
  };
}


// ===== Composição da aplicação (para arranque) =====
function CriarAplicacao({ publicUrl } = {}) {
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
  http.createServer(CriarAplicacao({ publicUrl: process.env.PUBLIC_URL })).listen(porta, '0.0.0.0', () => {
    console.log(`TriUrgHosp na porta ${porta} ...`);
  });
}

module.exports = { CriarAplicacao };

