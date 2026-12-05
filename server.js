'use strict';
// Servidor RESTful do AP: camada HTTP, raiz de composição e arranque.
const http = require('node:http');
const { escapeHtml } = require('./dados');
const { Repository, ConfigurationManager, ExecutionManager, Evaluator } = require('./componentes');
const { ValidationAnalyticsEngine } = require('./analytics');

// ===== Camada HTTP (Web services RESTful) =====
// Camada HTTP (Web services RESTful) dos cinco pedidos da Inven!RA com URL fixos, mais o ficheiro de registo.

const PREFIXO = '/triurghosp';
const MAX_BODY = 64 * 1024;
const NOMES_ID_INSTANCIA = ['activityID', 'activityId', 'activity_id', 'instanceID', 'instanceId', 'id'];

function createApp({ configurationManager, executionManager, analyticsEngine, publicUrl }) {
  const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  function enviar(res, status, tipo, corpo) {
    res.writeHead(status, { ...CORS, 'Content-Type': `${tipo}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(corpo);
  }
  const json = (res, status, obj) => enviar(res, status, 'application/json', JSON.stringify(obj));
  const html = (res, status, corpo) => enviar(res, status, 'text/html', corpo);
  const texto = (res, status, corpo) => enviar(res, status, 'text/plain', corpo);

  function baseUrl(req) {
    if (publicUrl) return publicUrl.replace(/\/+$/, '');
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
    return `${/^https?$/.test(proto) ? proto : 'http'}://${/^[a-z0-9.-]+(:\d+)?$/i.test(host) ? host : 'localhost'}`;
  }

  function lerCorpo(req) {
    return new Promise((resolve, reject) => {
      let tamanho = 0;
      const partes = [];
      req.on('data', (p) => {
        tamanho += p.length;
        if (tamanho > MAX_BODY) { reject(Object.assign(new Error('Corpo do pedido demasiado grande'), { status: 413 })); req.destroy(); return; }
        partes.push(p);
      });
      req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
      req.on('error', reject);
    });
  }

  // Aceita JSON (formato da especificação) e, por tolerância, application/x-www-form-urlencoded.
  function interpretarCorpo(bruto) {
    if (!bruto.trim()) return {};
    try { return JSON.parse(bruto); } catch (_) { /* tenta formulário */ }
    const form = Object.fromEntries(new URLSearchParams(bruto));
    if (Object.keys(form).length) return form;
    throw Object.assign(new Error('Corpo inválido: esperado JSON, por exemplo {"activityID": "..."}'), { status: 400 });
  }

  function idDaInstancia(url, corpo) {
    for (const nome of NOMES_ID_INSTANCIA) {
      const v = (corpo && typeof corpo[nome] === 'string' && corpo[nome]) || url.searchParams.get(nome);
      if (v) return v.trim();
    }
    const unicos = [...url.searchParams.values()];
    return unicos.length === 1 ? unicos[0].trim() : null; // parâmetro único com outro nome
  }

  const idValido = (id) => typeof id === 'string' && id.length > 0 && id.length <= 128;

  function ficheiroRegisto(base) {
    return {
      name: 'Triagem de Urgência Hospitalar - Treino de decisão clínica',
      config_url: `${base}${PREFIXO}/config.html`,
      json_params_url: `${base}${PREFIXO}/json-params`,
      user_url: `${base}${PREFIXO}/deploy`,
      analytics_url: `${base}${PREFIXO}/analytics`,
      analytics_list_url: `${base}${PREFIXO}/list-analytics`,
    };
  }

  function paginaInicial(base) {
    const reg = ficheiroRegisto(base);
    const linhas = Object.entries(reg).filter(([k]) => k !== 'name')
      .map(([k, v]) => `<li><code>${escapeHtml(k)}</code>: <a href="${escapeHtml(v)}">${escapeHtml(v)}</a></li>`).join('');
    return `<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><title>AP Triagem de Urgência Hospitalar</title></head><body style="font-family:system-ui,sans-serif;margin:1.2rem">
<h1>Activity Provider: Triagem de Urgência Hospitalar</h1>
<p>Serviços da Inven!RA (dados de exemplo). Ficheiro de registo: <a href="${PREFIXO}/registo.json">${PREFIXO}/registo.json</a></p>
<ul>${linhas}</ul></body></html>`;
  }

  async function tratar(req, res) {
    const url = new URL(req.url, 'http://interno');
    const caminho = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    const metodo = req.method;
    const base = baseUrl(req);

    if (metodo === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }

    if (caminho === '/' && metodo === 'GET') return html(res, 200, paginaInicial(base));
    if (caminho === '/health' && metodo === 'GET') return texto(res, 200, 'ok');
    if (caminho === `${PREFIXO}/registo.json` && metodo === 'GET') return json(res, 200, ficheiroRegisto(base));

    // 1. config_url: GET sem parâmetros -> página de configuração (bloco de código Web, sem botão "Guardar")
    if (caminho === `${PREFIXO}/config.html` && metodo === 'GET') return html(res, 200, configurationManager.getConfigPage());

    // 2. json_params_url: GET sem parâmetros -> lista dos campos da página de configuração
    if (caminho === `${PREFIXO}/json-params` && metodo === 'GET') return json(res, 200, configurationManager.getJsonParams());

    // 3. user_url (deploy): GET com o identificador da instância -> URL de acesso à atividade
    if (caminho === `${PREFIXO}/deploy` && (metodo === 'GET' || metodo === 'POST')) {
      const corpo = metodo === 'POST' ? interpretarCorpo(await lerCorpo(req)) : {};
      const activityID = idDaInstancia(url, corpo);
      if (!idValido(activityID)) return json(res, 400, { error: 'Falta o identificador da instância da atividade (activityID).' });
      return texto(res, 200, executionManager.deploy(activityID, base));
    }

    // 5. analytics_list_url: GET sem parâmetros -> lista de analytics disponíveis
    if (caminho === `${PREFIXO}/list-analytics` && metodo === 'GET') return json(res, 200, analyticsEngine.listAnalytics());

    // 4. analytics_url: POST {"activityID": "..."} -> analytics de todos os alunos da instância
    if (caminho === `${PREFIXO}/analytics` && (metodo === 'POST' || metodo === 'GET')) {
      const corpo = metodo === 'POST' ? interpretarCorpo(await lerCorpo(req)) : {};
      const activityID = idDaInstancia(url, corpo);
      if (!idValido(activityID)) return json(res, 400, { error: 'Falta o identificador da instância da atividade (activityID).' });
      return json(res, 200, analyticsEngine.getAnalytics(activityID, base));
    }

    // URL dos analytics qualitativos "relatorio"
    if (caminho === `${PREFIXO}/relatorio` && metodo === 'GET') {
      const activityID = url.searchParams.get('activityID');
      const stdID = url.searchParams.get('stdID');
      if (!idValido(activityID) || !idValido(stdID)) return json(res, 400, { error: 'Parâmetros activityID e stdID obrigatórios.' });
      const pagina = analyticsEngine.getReportHtml(activityID, stdID);
      return pagina ? html(res, 200, pagina) : json(res, 404, { error: 'Aluno sem dados nesta atividade.' });
    }

    // 6. "Provide activity": fora do âmbito desta fase
    if (caminho === `${PREFIXO}/atividade`) return json(res, 501, { error: 'Provide activity ainda não implementado nesta fase do projeto.' });

    return json(res, 404, { error: 'Recurso não encontrado.' });
  }

  return async function handler(req, res) {
    try {
      await tratar(req, res);
    } catch (err) {
      if (res.headersSent) { res.end(); return; }
      if (err.status) return json(res, err.status, { error: err.message });
      console.error('Erro interno:', err);
      json(res, 500, { error: 'Erro interno do Activity Provider.' });
    }
  };
}

// ===== Composição e arranque =====
// Raiz de composição: cria os componentes, liga-os pelos portos internos e arranca o servidor HTTP.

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
