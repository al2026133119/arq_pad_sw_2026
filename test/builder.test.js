'use strict';
// Testes do padrão Builder (Director + ConcreteBuilders).
const test = require('node:test');
const assert = require('node:assert/strict');
const { AnalyticsDirector } = require('../src/analytics/analyticsDirector');
const { InvenRAAnalyticsBuilder } = require('../src/analytics/invenraAnalyticsBuilder');
const { HtmlReportBuilder } = require('../src/analytics/htmlReportBuilder');
const { AnalyticsBuilder } = require('../src/analytics/analyticsBuilder');
const { CATALOGO } = require('../src/analytics/analyticsCatalog');

const resultado = () => ({
  stdID: '77', totalCasos: 4, concluidos: 2, acertos: 1, subtriagens: 1, sobretriagens: 0, tempoMedio: 30.4,
  reportUrl: 'https://ap/relatorio?x=1',
  casos: [
    { casoId: 'Caso1', corEscolhida: 'vermelho', referencia: 'vermelho', resultado: 'acerto', segundos: 20, justificacao: 'ok' },
    { casoId: 'Caso2', corEscolhida: 'amarelo', referencia: 'laranja', resultado: 'subtriagem', segundos: 41, justificacao: '<script>x</script>' },
  ],
});

test('o mesmo Director constrói representações diferentes com ConcreteBuilders diferentes', () => {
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
});

test('o produto JSON respeita o catálogo (nomes, ordem e tipos)', () => {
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
  assert.equal(v('relatorio'), 'https://ap/relatorio?x=1');
});

test('construção incompleta não produz um analytics inconsistente', () => {
  const b = new InvenRAAnalyticsBuilder().reset('1');
  b.addProgress(1, 2);
  assert.throws(() => b.getResult(), /Construção incompleta/);
});

test('reset permite reutilizar o mesmo Builder sem misturar alunos', () => {
  const b = new InvenRAAnalyticsBuilder();
  const dir = new AnalyticsDirector();
  dir.construct(b, { ...resultado(), stdID: 'A' });
  const primeiro = b.getResult();
  dir.construct(b, { ...resultado(), stdID: 'B', concluidos: 0, acertos: 0, subtriagens: 0, tempoMedio: 0, casos: [] });
  assert.equal(primeiro.inveniraStdID, 'A');
  assert.equal(b.getResult().inveniraStdID, 'B');
});

test('o relatório HTML escapa conteúdo do aluno (sem XSS)', () => {
  const b = new HtmlReportBuilder();
  new AnalyticsDirector().construct(b, resultado());
  const h = b.getResult();
  assert.doesNotMatch(h, /<script>x<\/script>/);
  assert.match(h, /&lt;script&gt;x&lt;\/script&gt;/);
});

test('a interface abstrata obriga a implementar reset() e getResult()', () => {
  const abstrato = new AnalyticsBuilder();
  assert.throws(() => abstrato.reset('1'));
  assert.throws(() => abstrato.getResult());
});
