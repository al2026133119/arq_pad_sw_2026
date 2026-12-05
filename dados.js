'use strict';
// Dados de exemplo, regras do domínio (Manchester) e catálogo de analytics.

// ===== Utilitário =====
function escapeHtml(valor) {
  return String(valor).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ===== Dados de exemplo =====
// Dados de exemplo desta fase (o AP responde com dados de exemplo aos pedidos da Inven!RA).

// Casos clínicos (sintomas e sinais vitais) e respetiva prioridade de referência.
// A prioridade de referência nunca sai do AP: só o Repository a guarda e só o Evaluator a consulta.
const CASOS = Object.freeze({
  Caso1: { sintomas: 'Dor torácica opressiva com irradiação para o braço esquerdo, sudorese', sinaisVitais: { fc: 112, tas: 92, spo2: 93, temp: 36.6 }, referencia: 'vermelho' },
  Caso2: { sintomas: 'Dificuldade respiratória moderada, tosse com expetoração', sinaisVitais: { fc: 104, tas: 128, spo2: 90, temp: 38.2 }, referencia: 'laranja' },
  Caso3: { sintomas: 'Dor abdominal na fossa ilíaca direita, vómitos', sinaisVitais: { fc: 96, tas: 124, spo2: 98, temp: 37.9 }, referencia: 'amarelo' },
  Caso4: { sintomas: 'Entorse do tornozelo com edema ligeiro, sem deformidade', sinaisVitais: { fc: 78, tas: 122, spo2: 99, temp: 36.5 }, referencia: 'verde' },
  Caso5: { sintomas: 'Pedido de renovação de receita, assintomático', sinaisVitais: { fc: 72, tas: 118, spo2: 99, temp: 36.4 }, referencia: 'azul' },
});

// Tentativas dos alunos (exemplo): stdID -> lista de { casoId, corEscolhida, segundos, justificacao }.
const TENTATIVAS = Object.freeze({
  '1001': [
    { casoId: 'Caso1', corEscolhida: 'vermelho', segundos: 42, justificacao: 'Suspeita de síndrome coronário agudo com hipotensão.' },
    { casoId: 'Caso2', corEscolhida: 'amarelo', segundos: 65, justificacao: 'Febre e tosse, saturação aceitável.' },
    { casoId: 'Caso3', corEscolhida: 'amarelo', segundos: 51, justificacao: 'Possível apendicite, hemodinamicamente estável.' },
    { casoId: 'Caso4', corEscolhida: 'amarelo', segundos: 38, justificacao: 'Dor com limitação funcional.' },
    { casoId: 'Caso5', corEscolhida: 'azul', segundos: 20, justificacao: 'Sem queixas agudas.' },
  ],
  '1002': [
    { casoId: 'Caso1', corEscolhida: 'laranja', segundos: 80, justificacao: 'Dor torácica, mas doente estável.' },
    { casoId: 'Caso2', corEscolhida: 'laranja', segundos: 58, justificacao: 'SpO2 de 90% com dispneia.' },
    { casoId: 'Caso3', corEscolhida: 'verde', segundos: 47, justificacao: 'Dor abdominal sem sinais de alarme.' },
  ],
  '1003': [],
});

// ===== Domínio: Protocolo de Manchester =====
// Domínio: níveis de prioridade do Protocolo de Manchester.
// urgência: quanto maior o número, mais urgente.
const URGENCIA = Object.freeze({ azul: 1, verde: 2, amarelo: 3, laranja: 4, vermelho: 5 });

function ehCorValida(cor) {
  return Object.prototype.hasOwnProperty.call(URGENCIA, cor);
}

// acerto | subtriagem (atribuída MENOS urgente do que a esperada) | sobretriagem (MAIS urgente)
function classificar(corEscolhida, corReferencia) {
  const a = URGENCIA[corEscolhida];
  const b = URGENCIA[corReferencia];
  if (a === b) return 'acerto';
  return a < b ? 'subtriagem' : 'sobretriagem';
}

// ===== Catálogo de analytics (fonte única de list-analytics e do Builder) =====
// Catálogo dos analytics recolhidos pelo AP: fonte única da verdade.
//  - analytics_list_url devolve este catálogo;
//  - os Builders usam-no para garantir que o analytics construído tem exatamente os campos registados.
const CATALOGO = Object.freeze({
  qualAnalytics: Object.freeze([
    Object.freeze({ name: 'justificacoes', type: 'text/plain' }),
    Object.freeze({ name: 'relatorio', type: 'URL' }),
  ]),
  quantAnalytics: Object.freeze([
    Object.freeze({ name: 'iniciou', type: 'boolean' }),
    Object.freeze({ name: 'concluiu', type: 'boolean' }),
    Object.freeze({ name: 'percentagem_concluidos', type: 'integer' }),
    Object.freeze({ name: 'percentagem_precisao', type: 'integer' }),
    Object.freeze({ name: 'tempo_medio', type: 'integer' }),
    Object.freeze({ name: 'numero_subtriagens', type: 'integer' }),
    Object.freeze({ name: 'numero_sobretriagens', type: 'integer' }),
  ]),
});

function copiaDoCatalogo() {
  return {
    qualAnalytics: CATALOGO.qualAnalytics.map((a) => ({ ...a })),
    quantAnalytics: CATALOGO.quantAnalytics.map((a) => ({ ...a })),
  };
}

module.exports = { escapeHtml, CASOS, TENTATIVAS, URGENCIA, ehCorValida, classificar, CATALOGO, copiaDoCatalogo };
