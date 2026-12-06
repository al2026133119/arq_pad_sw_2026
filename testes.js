'use strict';


const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { CriarAplicacao } = require('./server');
const { AnalyticsBuilder, InvenRAAnalyticsBuilder, HtmlReportBuilder, AnalyticsDirector } = require('./analytics');
const { CATALOGO } = require('./dados');


// ===== API REST =====
{
  let servidor, base;
  test.before(async () => {
    servidor = http.createServer(CriarAplicacao());
    await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${servidor.address().port}`;
  });
  test.after(() => servidor.close());

  const get = (p) => fetch(base + p);
  const post = (p, corpo) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });

  test('config_url:', async () => {
    const r = await get('/triurghosp/config.html');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /text\/html/);
    const h = await r.text();
    for (const nome of ['casos_clinicos', 'tempo_limite', 'criterio_validacao']) assert.match(h, new RegExp(`name="${nome}"`));
    assert.doesNotMatch(h, /type="submit"|<button/i);
  });

  test('json_params_url:', async () => {
    const r = await get('/triurghosp/json-params');
    assert.equal(r.status, 200);
    const lista = await r.json();
    assert.deepEqual(lista.map((p) => p.name), ['casos_clinicos', 'tempo_limite', 'criterio_validacao']);
    assert.ok(lista.every((p) => p.type === 'text/plain'));
    const h = await (await get('/triurghosp/config.html')).text();
    for (const p of lista) assert.match(h, new RegExp(`name="${p.name}"`), `Campo ${p.name} necessário.`);
  });

  test('user_url (deploy):', async () => {
    const r = await get('/triurghosp/deploy?activityID=IAP1-A3');
    assert.equal(r.status, 200);
    const url = (await r.text()).trim();
    assert.match(url, /^https?:\/\/[^/]+\/triurghosp\/atividade\?id=IAP1-A3$/);
  });

  test('++ Aceitação de um outro parâmetro; rejeição de pedido sem identificador.', async () => {
    assert.equal((await get('/triurghosp/deploy?instancia=xyz')).status, 200);
    const r = await get('/triurghosp/deploy');
    assert.equal(r.status, 400);
    assert.ok((await r.json()).error);
  });

  test('analytics_list_url:', async () => {
    const r = await get('/triurghosp/list-analytics');
    assert.equal(r.status, 200);
    const c = await r.json();
    assert.deepEqual(c.qualAnalytics.map((a) => a.name), ['justificacoes', 'relatorio']);
    assert.deepEqual(c.quantAnalytics.map((a) => a.name), ['iniciou', 'concluiu', 'percentagem_concluidos', 'percentagem_precisao', 'tempo_medio', 'numero_subtriagens', 'numero_sobretriagens']);
    for (const a of [...c.qualAnalytics, ...c.quantAnalytics]) assert.ok(a.name === a.name.trim() && a.type, 'Nomes não trimmed e/ou sem tipo definido.');
  });

  test('analytics_url:', async () => {
    const lista = await (await get('/triurghosp/list-analytics')).json();
    const r = await post('/triurghosp/analytics', { activityID: 'IAP1-A3' });
    assert.equal(r.status, 200);
    const alunos = await r.json();
    assert.deepEqual(alunos.map((a) => a.inveniraStdID), ['1001', '1002', '1003']);
    for (const a of alunos) {
      assert.deepEqual(a.quantAnalytics.map(({ name, type }) => ({ name, type })), lista.quantAnalytics);
      assert.deepEqual(a.qualAnalytics.map(({ name, type }) => ({ name, type })), lista.qualAnalytics);
    }
    const v = (aluno, nome) => [...aluno.quantAnalytics, ...aluno.qualAnalytics].find((x) => x.name === nome).value;
    const [a1, a2, a3] = alunos;
    // 1001: 5/5 concluídos; Caso2 laranja->amarelo (sub), Caso4 verde->amarelo (sobre): 3 acertos em 5
    assert.equal(v(a1, 'concluiu'), true);
    assert.equal(v(a1, 'percentagem_concluidos'), 100);
    assert.equal(v(a1, 'percentagem_precisao'), 60);
    assert.equal(v(a1, 'numero_subtriagens'), 1);
    assert.equal(v(a1, 'numero_sobretriagens'), 1);
    assert.equal(v(a1, 'tempo_medio'), 43);
    // 1002: 3/5 concluídos; Caso1 vermelho->laranja (sub), Caso3 amarelo->verde (sub): 1 acerto em 3
    assert.equal(v(a2, 'concluiu'), false);
    assert.equal(v(a2, 'percentagem_concluidos'), 60);
    assert.equal(v(a2, 'percentagem_precisao'), 33);
    assert.equal(v(a2, 'numero_subtriagens'), 2);
    // 1003: não iniciou
    assert.equal(v(a3, 'iniciou'), false);
    assert.equal(v(a3, 'percentagem_concluidos'), 0);
    assert.equal(typeof v(a1, 'relatorio'), 'string');
  });

  test('++ Rejeição de pedido sem activityID/JSON válido.', async () => {
    assert.equal((await post('/triurghosp/analytics', {})).status, 400);
    const r = await fetch(base + '/triurghosp/analytics', { method: 'POST', body: '{nao-json' });
    assert.equal(r.status, 400);
  });

  test('Relatório (abre para aluno com dados; 400 para sem stdID e 404 para aluno desconhecido):', async () => {
    const [a1] = await (await post('/triurghosp/analytics', { activityID: 'X' })).json();
    const url = a1.qualAnalytics.find((x) => x.name === 'relatorio').value;
    const ok = await get(new URL(url).pathname + new URL(url).search);
    assert.equal(ok.status, 200);
    const pagina = await ok.text();
    assert.match(pagina, /Esperada/);
    assert.match(pagina, /subtriagem/);
    assert.equal((await get('/triurghosp/relatorio?activityID=X')).status, 400);
    assert.equal((await get('/triurghosp/relatorio?activityID=X&stdID=9999')).status, 404);
  });

  test('Provide Activity ainda não implementado (404); rota desconhecida (404).', async () => {
    assert.equal((await get('/triurghosp/atividade?id=1')).status, 404);
    assert.equal((await get('/inexistente')).status, 404);
  });

  test('Validação do ficheiro de registo do Activity Provider.', async () => {
    const reg = await (await get('/triurghosp/registo.json')).json();
    assert.deepEqual(Object.keys(reg), ['name', 'config_url', 'json_params_url', 'user_url', 'analytics_url', 'analytics_list_url']);
    assert.match(reg.config_url, /\/triurghosp\/config\.html$/);
  });
}


// ===== Padrão Builder =====
{
  const resultado = () => ({
    stdID: '77', totalCasos: 4, concluidos: 2, acertos: 1, subtriagens: 1, sobretriagens: 0, tempoMedio: 30.4,
    reportUrl: 'relatorio?x=1',
    casos: [
      { casoId: 'Caso1', corEscolhida: 'vermelho', referencia: 'vermelho', resultado: 'acerto', segundos: 20, justificacao: 'ok' },
      { casoId: 'Caso2', corEscolhida: 'amarelo', referencia: 'laranja', resultado: 'subtriagem', segundos: 41, justificacao: '<script>x</script>' },
    ],
  });

  test('Director -> ConcreteBuilders', () => {
    const dir = new AnalyticsDirector();
    const json = new InvenRAAnalyticsBuilder();
    const html = new HtmlReportBuilder();
    dir.construct(json, resultado());
    dir.construct(html, resultado());
    const a = json.getResult();
    const h = html.getResult();
    assert.equal(typeof a, 'object');
    assert.equal(typeof h, 'string');
    assert.equal(a.inveniraStdID, '77');
    assert.match(h, /Aluno Inven!RA: <strong>77<\/strong>/);
    assert.match(h, /&lt;script&gt;x&lt;\/script&gt;/);
  });

  test('JSON -vs- Catálogo (nomes, ordem e tipos)', () => {
    const b = new InvenRAAnalyticsBuilder();
    new AnalyticsDirector().construct(b, resultado());
    const p = b.getResult();
    assert.deepEqual(p.quantAnalytics.map(({ name, type }) => ({ name, type })), CATALOGO.quantAnalytics);
    assert.deepEqual(p.qualAnalytics.map(({ name, type }) => ({ name, type })), CATALOGO.qualAnalytics);
    const v = (n) => [...p.quantAnalytics, ...p.qualAnalytics].find((x) => x.name === n).value;
    assert.equal(v('percentagem_concluidos'), 50);
    assert.equal(v('percentagem_precisao'), 50);
    assert.equal(v('tempo_medio'), 30);
    assert.equal(v('justificacoes'), 'Caso1: ok | Caso2: <script>x</script>');
    assert.equal(v('relatorio'), 'relatorio?x=1');
  });

  test('AnalyticsBuilder - Erro nos métodos obrigatórios', () => {
    const baseBuilder = new AnalyticsBuilder();
    assert.throws(() => baseBuilder.reset('1'));
    assert.throws(() => baseBuilder.getResult());
  });
}

