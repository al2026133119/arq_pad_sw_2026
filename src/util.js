'use strict';
const crypto = require('node:crypto');

function escapeHtml(valor) {
  return String(valor).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Assinatura dos URL de relatório: só quem recebeu o URL (a Inven!RA, via analytics_url) o consegue usar.
// Garante que as prioridades de referência, que o relatório mostra ao professor, não são expostas ao aluno.
function assinar(segredo, activityID, stdID) {
  return crypto.createHmac('sha256', segredo).update(`${activityID}\n${stdID}`).digest('hex').slice(0, 32);
}

function assinaturaValida(segredo, activityID, stdID, assinatura) {
  if (typeof assinatura !== 'string') return false;
  const esperada = Buffer.from(assinar(segredo, activityID, stdID));
  const recebida = Buffer.from(assinatura);
  return esperada.length === recebida.length && crypto.timingSafeEqual(esperada, recebida);
}

module.exports = { escapeHtml, assinar, assinaturaValida };
