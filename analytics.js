'use strict';
// Padrão de criação BUILDER (Director + ConcreteBuilders) e ValidationAnalyticsEngine (o cliente do padrão).
const { escapeHtml, CATALOGO, copiaDoCatalogo } = require('./dados');
const esc = escapeHtml;

// ===== Builder (abstrato) =====
// PADRÃO DE CRIAÇÃO: BUILDER.  Papel: «Builder» (interface IAnalyticsBuilder + IAnalyticsResult).
//
// Um analytics de aluno tem muitas partes (7 quantitativas + 2 qualitativas) que têm de coincidir com o
// catálogo registado, e o mesmo conteúdo é entregue em representações diferentes (JSON para a Inven!RA,
// HTML para o relatório do professor). O Builder separa o PROCESSO de construção (Director) da REPRESENTAÇÃO.
//
// Os passos têm implementação vazia por omissão: cada ConcreteBuilder redefine só os que lhe interessam.
class AnalyticsBuilder {
  // --- IAnalyticsBuilder: passos de construção (chamados pelo Director) ---
  reset(/* stdID */) { throw new Error('reset() não implementado'); }
  addProgress(/* concluidos, total */) {}
  addAccuracy(/* acertos, concluidos */) {}
  addTiming(/* tempoMedioSegundos */) {}
  addTriageErrors(/* subtriagens, sobretriagens */) {}
  addJustifications(/* [{ casoId, texto }] */) {}
  addCaseHistory(/* [{ casoId, corEscolhida, referencia, resultado, segundos, justificacao }] */) {}
  addReportLink(/* url */) {}

  // --- IAnalyticsResult: obtenção do produto (chamada pelo cliente, depois do Director) ---
  getResult() { throw new Error('getResult() não implementado'); }
}

// ===== ConcreteBuilder 1: JSON da Inven!RA =====
// «ConcreteBuilder» 1: produz o analytics de um aluno no formato JSON da Inven!RA
// ({ inveniraStdID, quantAnalytics:[{name,type,value}], qualAnalytics:[{name,type,value}] }).

class InvenRAAnalyticsBuilder extends AnalyticsBuilder {
  reset(stdID) {
    this._stdID = String(stdID);
    this._valores = new Map();
    return this;
  }

  _definir(nome, valor) { this._valores.set(nome, valor); }

  addProgress(concluidos, total) {
    this._definir('iniciou', concluidos > 0);
    this._definir('concluiu', total > 0 && concluidos >= total);
    this._definir('percentagem_concluidos', total > 0 ? Math.round((concluidos / total) * 100) : 0);
  }

  addAccuracy(acertos, concluidos) {
    this._definir('percentagem_precisao', concluidos > 0 ? Math.round((acertos / concluidos) * 100) : 0);
  }

  addTiming(tempoMedioSegundos) { this._definir('tempo_medio', Math.round(tempoMedioSegundos)); }

  addTriageErrors(subtriagens, sobretriagens) {
    this._definir('numero_subtriagens', subtriagens);
    this._definir('numero_sobretriagens', sobretriagens);
  }

  addJustifications(lista) {
    this._definir('justificacoes', lista.map((j) => `${j.casoId}: ${j.texto}`).join(' | '));
  }

  addReportLink(url) { this._definir('relatorio', url); }

  // O produto só é entregue se tiver TODOS os analytics do catálogo, pela ordem e com os tipos registados.
  getResult() {
    const montar = (definicoes) => definicoes.map(({ name, type }) => {
      if (!this._valores.has(name)) throw new Error(`Construção incompleta: falta o analytic "${name}"`);
      return { name, type, value: this._valores.get(name) };
    });
    return {
      inveniraStdID: this._stdID,
      quantAnalytics: montar(CATALOGO.quantAnalytics),
      qualAnalytics: montar(CATALOGO.qualAnalytics),
    };
  }
}

// ===== ConcreteBuilder 2: relatório HTML =====
// «ConcreteBuilder» 2: o MESMO processo de construção (Director), outra representação:
// a página de relatório do AP, onde o professor confronta a prioridade escolhida com a esperada.

const COR_CSS = { vermelho: '#c62828', laranja: '#ef6c00', amarelo: '#f9a825', verde: '#2e7d32', azul: '#1565c0' };

class HtmlReportBuilder extends AnalyticsBuilder {
  reset(stdID) {
    this._stdID = String(stdID);
    this._resumo = [];
    this._historico = [];
    return this;
  }

  addProgress(concluidos, total) { this._resumo.push(['Casos concluídos', `${concluidos} de ${total}`]); }
  addAccuracy(acertos, concluidos) { this._resumo.push(['Precisão da triagem', concluidos > 0 ? `${Math.round((acertos / concluidos) * 100)}% (${acertos}/${concluidos})` : '-']); }
  addTiming(s) { this._resumo.push(['Tempo médio por caso', `${Math.round(s)} s`]); }
  addTriageErrors(sub, sobre) { this._resumo.push(['Subtriagens / sobretriagens', `${sub} / ${sobre}`]); }
  addCaseHistory(linhas) { this._historico = linhas; }
  // addJustifications e addReportLink: este builder não precisa (as justificações vêm no histórico).

  getResult() {
    const resumo = this._resumo.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
    const pastilha = (cor) => `<span class="cor" style="background:${COR_CSS[cor] || '#666'}">${esc(cor)}</span>`;
    const linhas = this._historico.map((c) => `<tr class="${esc(c.resultado)}"><td>${esc(c.casoId)}</td><td>${pastilha(c.corEscolhida)}</td><td>${pastilha(c.referencia)}</td><td>${esc(c.resultado)}</td><td>${esc(c.segundos)}</td><td>${esc(c.justificacao)}</td></tr>`).join('')
      || '<tr><td colspan="6">Sem tentativas registadas.</td></tr>';
    return `<!DOCTYPE html>
<html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Relatório de triagem: aluno ${esc(this._stdID)}</title>
<style>
 body{font-family:system-ui,sans-serif;margin:1.2rem;color:#1a1a1a}
 table{border-collapse:collapse;margin-bottom:1.2rem}
 th,td{border:1px solid #ccc;padding:.4rem .6rem;text-align:left;font-size:.9rem;vertical-align:top}
 th{background:#f2f2f2}
 .cor{color:#fff;border-radius:3px;padding:.1rem .5rem;font-weight:600}
 tr.subtriagem td:nth-child(4){color:#c62828;font-weight:600}
 tr.sobretriagem td:nth-child(4){color:#ef6c00;font-weight:600}
 tr.acerto td:nth-child(4){color:#2e7d32}
</style></head><body>
<h1>Relatório de triagem (dados de exemplo)</h1>
<p>Aluno Inven!RA: <strong>${esc(this._stdID)}</strong></p>
<table>${resumo}</table>
<table><thead><tr><th>Caso</th><th>Escolhida</th><th>Esperada</th><th>Resultado</th><th>Tempo (s)</th><th>Justificação do aluno</th></tr></thead>
<tbody>${linhas}</tbody></table>
</body></html>`;
  }
}

// ===== Director =====
// «Director» do padrão Builder: conhece a SEQUÊNCIA de construção de um analytics de aluno,
// mas não sabe qual a representação produzida (isso é decidido pelo ConcreteBuilder recebido).
class AnalyticsDirector {
  // resultado: StudentResult calculado pelo Evaluator (ver validationAnalyticsEngine.js)
  construct(builder, resultado) {
    builder.reset(resultado.stdID);
    builder.addProgress(resultado.concluidos, resultado.totalCasos);
    builder.addAccuracy(resultado.acertos, resultado.concluidos);
    builder.addTiming(resultado.tempoMedio);
    builder.addTriageErrors(resultado.subtriagens, resultado.sobretriagens);
    builder.addJustifications(resultado.casos.map((c) => ({ casoId: c.casoId, texto: c.justificacao })));
    builder.addCaseHistory(resultado.casos);
    builder.addReportLink(resultado.reportUrl);
  }
}

// ===== Cliente: ValidationAnalyticsEngine =====
// Componente ValidationAnalyticsEngine. Porto externo fornecido: pValidationAnalytics (IValidationAnalytics).
// Subcomponentes: AnalyticsFacade (esta classe), Evaluator, AnalyticsDirector, InvenRAAnalyticsBuilder, HtmlReportBuilder.
// Porto interno requerido: p4 -> Repository (FetchStudentAttemptsMsg, FetchReferencePriorityMsg, ...).
//
// Esta classe é o CLIENTE do padrão Builder: escolhe o ConcreteBuilder, entrega-o ao Director e obtém o produto.

class ValidationAnalyticsEngine {
  constructor({ repository, evaluator, director = new AnalyticsDirector() }) {
    this._repo = repository;
    this._evaluator = evaluator;
    this._director = director;
  }

  // GET analytics_list_url
  listAnalytics() { return copiaDoCatalogo(); }

  // POST analytics_url {activityID}: analytics de todos os alunos da instância
  getAnalytics(activityID, baseUrl) {
    const totalCasos = this._repo.listCaseIds().length;
    const tentativas = this._repo.fetchStudentAttempts(activityID);
    return Object.entries(tentativas).map(([stdID, lista]) => {
      const resultado = this._evaluator.summarize(stdID, lista, totalCasos);
      resultado.reportUrl = this._urlRelatorio(baseUrl, activityID, stdID);
      const builder = new InvenRAAnalyticsBuilder();        // 1. o cliente escolhe o ConcreteBuilder
      this._director.construct(builder, resultado);          // 2. o Director dirige os passos de construção
      return builder.getResult();                            // 3. o cliente obtém o produto
    });
  }

  // GET do URL "relatorio": o MESMO Director com outro ConcreteBuilder
  getReportHtml(activityID, stdID) {
    const tentativas = this._repo.fetchStudentAttempts(activityID)[stdID];
    if (!tentativas) return null;
    const resultado = this._evaluator.summarize(stdID, tentativas, this._repo.listCaseIds().length);
    resultado.reportUrl = '';
    const builder = new HtmlReportBuilder();
    this._director.construct(builder, resultado);
    return builder.getResult();
  }

  _urlRelatorio(baseUrl, activityID, stdID) {
    const q = new URLSearchParams({ activityID, stdID });
    return `${baseUrl}/triurghosp/relatorio?${q}`;
  }
}

module.exports = { AnalyticsBuilder, InvenRAAnalyticsBuilder, HtmlReportBuilder, AnalyticsDirector, ValidationAnalyticsEngine };
