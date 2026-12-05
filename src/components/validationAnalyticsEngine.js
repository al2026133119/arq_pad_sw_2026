'use strict';
// Componente ValidationAnalyticsEngine. Porto externo fornecido: pValidationAnalytics (IValidationAnalytics).
// Subcomponentes: AnalyticsFacade (esta classe), Evaluator, AnalyticsDirector, InvenRAAnalyticsBuilder, HtmlReportBuilder.
// Porto interno requerido: p4 -> Repository (FetchStudentAttemptsMsg, FetchReferencePriorityMsg, ...).
//
// Esta classe é o CLIENTE do padrão Builder: escolhe o ConcreteBuilder, entrega-o ao Director e obtém o produto.
const { copiaDoCatalogo } = require('../analytics/analyticsCatalog');
const { AnalyticsDirector } = require('../analytics/analyticsDirector');
const { InvenRAAnalyticsBuilder } = require('../analytics/invenraAnalyticsBuilder');
const { HtmlReportBuilder } = require('../analytics/htmlReportBuilder');
const { assinar } = require('../util');

class ValidationAnalyticsEngine {
  constructor({ repository, evaluator, director = new AnalyticsDirector(), segredoRelatorio }) {
    this._repo = repository;
    this._evaluator = evaluator;
    this._director = director;
    this._segredo = segredoRelatorio;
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
    const q = new URLSearchParams({ activityID, stdID, sig: assinar(this._segredo, activityID, stdID) });
    return `${baseUrl}/triurghosp/relatorio?${q}`;
  }
}

module.exports = { ValidationAnalyticsEngine };
