'use strict';


const { escapeHtml: esc, CATALOGO, copiaDoCatalogo } = require('./dados');


// ===== Builder =====

class AnalyticsBuilder {
  reset(/* stdID */) { throw new Error('reset() não implementado.'); }
  addProgress(/* concluidos, total */) {}
  addAccuracy(/* acertos, concluidos */) {}
  addTiming(/* tempoMedioSegundos */) {}
  addTriageErrors(/* subtriagens, sobretriagens */) {}
  addJustifications(/* [{ casoId, texto }] */) {}
  addCaseHistory(/* [{ casoId, corEscolhida, referencia, resultado, segundos, justificacao }] */) {}
  addReportLink(/* url */) {}
  getResult() { throw new Error('getResult() não implementado.'); }
}


// ===== ConcreteBuilder 1: JSON Inven!RA =====

class InvenRAAnalyticsBuilder extends AnalyticsBuilder {
  reset(stdID) {
    this._stdID = String(stdID);
    this._valores = new Map();
    return this;
  }

  addProgress(concluidos, total) {
    this._valores.set('iniciou', concluidos > 0);
    this._valores.set('concluiu', total > 0 && concluidos >= total);
    this._valores.set('percentagem_concluidos', total > 0 ? Math.round((concluidos / total) * 100) : 0);
  }

  addAccuracy(acertos, concluidos) {
    this._valores.set('percentagem_precisao', concluidos > 0 ? Math.round((acertos / concluidos) * 100) : 0);
  }

  addTiming(tempoMedioSegundos) { this._valores.set('tempo_medio', Math.round(tempoMedioSegundos)); }

  addTriageErrors(subtriagens, sobretriagens) {
    this._valores.set('numero_subtriagens', subtriagens);
    this._valores.set('numero_sobretriagens', sobretriagens);
  }

  addJustifications(lista) {
    this._valores.set('justificacoes', lista.map((j) => `${j.casoId}: ${j.texto}`).join(' | '));
  }

  addReportLink(url) { this._valores.set('relatorio', url); }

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


// ===== ConcreteBuilder 2: Relatório HTML =====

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

  getResult() {
    const resumo = this._resumo.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
    const linhas = this._historico.map((c) => `<tr><td>${esc(c.casoId)}</td><td>${esc(c.corEscolhida)}</td><td>${esc(c.referencia)}</td><td>${esc(c.resultado)}</td><td>${esc(c.segundos)}</td><td>${esc(c.justificacao)}</td></tr>`).join('')
      || '<tr><td colspan="6">Sem tentativas registadas.</td></tr>';
    return `<!DOCTYPE html>
<html lang="pt"><head><meta charset="utf-8"><title>Relatório de triagem: Aluno ${esc(this._stdID)}</title></head>
<body style="font-family:system-ui,sans-serif;margin:1.2rem">
<h1>Relatório de triagem</h1>
<p>Aluno Inven!RA: <strong>${esc(this._stdID)}</strong></p>
<table border="1" cellpadding="6">${resumo}</table>
<br>
<table border="1" cellpadding="6"><tr><th>Caso</th><th>Escolhida</th><th>Esperada</th><th>Resultado</th><th>Tempo (s)</th><th>Justificação do aluno</th></tr>${linhas}</table>
</body></html>`;
  }
}


// ===== Director =====

class AnalyticsDirector {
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


// ===== Cliente =====

class ValidationAnalyticsEngine {
  constructor({ repository, evaluator, director = new AnalyticsDirector() }) {
    this._repo = repository;
    this._evaluator = evaluator;
    this._director = director;
  }

  listAnalytics() { return copiaDoCatalogo(); }

  getAnalytics(activityID, baseUrl) {
    const totalCasos = this._repo.listCaseIds().length;
    return Object.entries(this._repo.fetchStudentAttempts(activityID)).map(([stdID, lista]) => {
      const resultado = this._evaluator.summarize(stdID, lista, totalCasos);
      resultado.reportUrl = `${baseUrl}/triurghosp/relatorio?${new URLSearchParams({ activityID, stdID })}`;
      const builder = new InvenRAAnalyticsBuilder();
      this._director.construct(builder, resultado);
      return builder.getResult();
    });
  }

  getReportHtml(activityID, stdID) {
    const tentativas = this._repo.fetchStudentAttempts(activityID)[stdID];
    if (!tentativas) return null;
    const resultado = this._evaluator.summarize(stdID, tentativas, this._repo.listCaseIds().length);
    resultado.reportUrl = '';
    const builder = new HtmlReportBuilder();
    this._director.construct(builder, resultado);
    return builder.getResult();
  }
}


module.exports = { AnalyticsBuilder, InvenRAAnalyticsBuilder, HtmlReportBuilder, AnalyticsDirector, ValidationAnalyticsEngine };

