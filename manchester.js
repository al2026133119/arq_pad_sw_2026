'use strict';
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

module.exports = { URGENCIA, ehCorValida, classificar };
