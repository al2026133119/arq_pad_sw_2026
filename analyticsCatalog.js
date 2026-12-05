'use strict';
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

module.exports = { CATALOGO, copiaDoCatalogo };
