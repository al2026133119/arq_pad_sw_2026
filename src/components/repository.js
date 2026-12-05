'use strict';
// Componente Repository. Porto fornecido: pRepo (interface IRepository).
// Clientes (cada ligação é um porto interno da arquitetura):
//   p1 ConfigurationManager -> Repository   SaveConfigurationMsg      (não usado nesta fase: a Inven!RA guarda a configuração)
//   p2 ExecutionManager     -> Repository   SaveInstanceMsg, FetchClinicalCaseMsg, SaveStudentAttemptMsg
//   p4 ValidationAnalyticsEngine -> Repository   FetchReferencePriorityMsg, FetchStudentAttemptsMsg, SaveAnalyticsMsg
// Armazenamento em memória, com os dados de exemplo.

const { CASOS, TENTATIVAS } = require('../data/sampleData');

const MAX_INSTANCIAS = 10000; // limite de memória num serviço público

class Repository {
  constructor({ casos = CASOS, tentativas = TENTATIVAS } = {}) {
    this._casos = casos;
    this._tentativas = tentativas;
    this._instancias = new Map(); // activityID -> { criadaEm }
    this._analyticsGuardados = new Map();
  }

  // --- p2 ---
  saveInstance(activityID) {
    if (!this._instancias.has(activityID)) {
      if (this._instancias.size >= MAX_INSTANCIAS) {
        this._instancias.delete(this._instancias.keys().next().value); // remove a mais antiga
      }
      this._instancias.set(activityID, { criadaEm: new Date().toISOString() });
    }
    return this._instancias.get(activityID);
  }

  hasInstance(activityID) { return this._instancias.has(activityID); }

  // FetchClinicalCaseMsg(case_id): sintomas e sinais vitais, SEM a prioridade de referência
  fetchClinicalCase(caseId) {
    const c = this._casos[caseId];
    return c ? { id: caseId, sintomas: c.sintomas, sinaisVitais: { ...c.sinaisVitais } } : null;
  }

  listCaseIds() { return Object.keys(this._casos); }

  // --- p4 ---
  // FetchReferencePriorityMsg(case_id)
  fetchReferencePriority(caseId) {
    const c = this._casos[caseId];
    return c ? c.referencia : null;
  }

  // FetchStudentAttemptsMsg(activity_id): nesta fase devolve dados de exemplo para qualquer instância
  fetchStudentAttempts(/* activityID */) {
    const copia = {};
    for (const [stdID, lista] of Object.entries(this._tentativas)) copia[stdID] = lista.map((t) => ({ ...t }));
    return copia;
  }

  // SaveAnalyticsMsg(metrics_data)
  saveAnalytics(activityID, stdID, metrics) {
    this._analyticsGuardados.set(`${activityID}::${stdID}`, metrics);
  }
}

module.exports = { Repository };
