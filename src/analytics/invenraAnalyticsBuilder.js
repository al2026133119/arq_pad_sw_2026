'use strict';
// «ConcreteBuilder» 1: produz o analytics de um aluno no formato JSON da Inven!RA
// ({ inveniraStdID, quantAnalytics:[{name,type,value}], qualAnalytics:[{name,type,value}] }).
const { AnalyticsBuilder } = require('./analyticsBuilder');
const { CATALOGO } = require('./analyticsCatalog');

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

module.exports = { InvenRAAnalyticsBuilder };
