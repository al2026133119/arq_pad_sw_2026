'use strict';
// Componente ExecutionManager. Porto externo fornecido: pUser (IExecution).
// Nesta fase implementa apenas o "Deploy" (user_url). O "Provide activity" (POST ao URL da instância,
// apresentação dos casos e submissões do aluno) fica para uma fase posterior.
// Porto interno p2 -> Repository (SaveInstanceMsg).

class ExecutionManager {
  constructor(repository) { this._repo = repository; }

  // user_url: prepara a instância para guardar analytics e devolve o URL que os alunos vão usar.
  deploy(activityID, baseUrl) {
    this._repo.saveInstance(activityID);
    return `${baseUrl}/triurghosp/atividade?id=${encodeURIComponent(activityID)}`;
  }
}

module.exports = { ExecutionManager };
