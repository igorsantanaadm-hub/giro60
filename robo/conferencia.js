// 🔎 CONFERÊNCIA DO YOUTUBE (26/12/2026): agendar no Buffer não garante que o vídeo saiu.
// Em 7 dias, 11 dos 18 vídeos não entraram no YouTube e ninguém soube. Agora, em toda rodada dos cliques, o robô olha os
// vídeos cujo horário já passou, pergunta ao Buffer (e ao YouTube) se entraram e avisa no Telegram, com o motivo.
// Só LÊ: não publica, não refaz e não apaga nada. Cada vídeo é conferido até ter resposta e avisado UMA vez só.
const c = require('./comum');

const ESPERA_MIN = 20;       // o Buffer leva alguns minutos para subir o vídeo
const DEMORA_MIN = 120;      // passou disso e ainda não saiu: avisa
const DESISTE_H = 24;        // sem conseguir conferir por 24 h: avisa também (nunca em silêncio)
const DIAS = 4;              // não mexe em vídeo mais velho que isso

// ================================================================== regras puras (testáveis sem internet)

// vídeos para conferir agora: { pauta, quando, id } (id vazio = nem chegou a ser agendado; o motivo está em buffer_falha)
function paraConferir(pautas, agora = new Date()) {
  const lista = [];
  for (const p of pautas) {
    if (p.youtube_conferido) continue;
    const y = (p.buffer_auto || {}).youtube;
    // nem agendou: só conta se o vídeo saiu nas outras redes e o Igor não agendou à mão (✅ Agendado no Buffer)
    const falha = !p.buffer && Object.keys(p.redes || {}).length ? p.buffer_falha : null;
    const quando = y ? (y.quando || y.criado_em) : falha && falha.quando;
    const min = (agora - Date.parse(quando || '')) / 60000;
    if (min >= ESPERA_MIN && min <= DIAS * 1440) lista.push({ pauta: p, quando, id: y ? y.id : '' });
  }
  return lista;
}

// buffer = { status, motivo } ou { falhou: 'texto' } · noYoutube = true, false ou null (não deu para saber)
// → { ok: true } | { problema: 'motivo' } | null (ainda não dá para dizer: confere na próxima rodada)
function decidir({ buffer, noYoutube, minutos }) {
  const status = String((buffer && buffer.status) || '').toLowerCase();
  if (status === 'error') return { problema: buffer.motivo || 'o Buffer marcou erro, sem dizer o motivo' };
  if (noYoutube === true) return { ok: true };
  if (status === 'sent') {
    if (noYoutube === null) return { ok: true };            // sem a chave do YouTube, vale a palavra do Buffer
    return minutos >= DEMORA_MIN ? { problema: 'o Buffer diz que publicou, mas o vídeo não aparece no canal' } : null;
  }
  if (status) return minutos >= DEMORA_MIN ? { problema: 'continua parado no Buffer (situação: ' + status + ')' } : null;
  return minutos >= DESISTE_H * 60 ? { problema: 'não consegui conferir: ' + ((buffer && buffer.falhou) || 'o Buffer não respondeu') } : null;
}

function mensagem(problemas) {
  const ag = require('./agenda');
  return '⚠️ Não entrou no YouTube:\n' + problemas.map(x => '\n• ' + x.pauta.id + ' (' + ag.diaHoraBR(x.quando) + ') ' +
    ((x.pauta.roteiro || {}).titulo || '') + '\n  Motivo: ' + String(x.problema).slice(0, 300)).join('\n');
}

// ================================================================== leitura (internet)

// situação do post no Buffer. Os campos do erro são descobertos na hora (a API é nova e muda).
let camposErro = null;
async function situacaoNoBuffer(id) {
  const b = require('./buffer');
  if (camposErro === null) {
    const t = (await b.api('query { __type(name: "PostPublishingError") { fields { name type { kind ofType { kind } } } } }')).__type;
    camposErro = ((t && t.fields) || []).filter(f => ['SCALAR', 'ENUM'].includes((f.type.ofType || f.type).kind)).map(f => f.name);
  }
  const p = (await b.api('query ($v: PostInput!) { post(input: $v) { status' + (camposErro.length ? ' error { ' + camposErro.join(' ') + ' }' : '') + ' } }',
    { v: { id } })).post;
  if (!p) throw new Error('o Buffer não achou o post');
  const e = p.error || {};
  return { status: p.status, motivo: e.message || Object.values(e).filter(v => typeof v === 'string').join(' · ') };
}

// o vídeo está no canal? true, false ou null (sem chave ou o YouTube não respondeu)
async function estaNoYoutube(cfg, quando) {
  if (!process.env.YOUTUBE_API_KEY) return null;
  try { await require('./youtube').numerosDoVideo(cfg, quando); return true; }
  catch (e) {
    if (/nenhum vídeo do canal/.test(e.message)) return false;
    c.log('conferência do YouTube: ' + e.message);
    return null;
  }
}

// m = peças trocáveis no teste; no robô, as de verdade
async function conferir(cfg, pautas, salvar, agora = new Date(), m = {}) {
  const buffer = m.buffer || situacaoNoBuffer, youtube = m.youtube || estaNoYoutube, avisar = m.avisar || (t => c.telegram(t));
  const problemas = [];
  for (const x of paraConferir(pautas, agora)) {
    let r;
    if (!x.id) r = { problema: 'nem foi agendado: ' + x.pauta.buffer_falha.motivo };
    else {
      let s;
      try { s = await buffer(x.id); } catch (e) { s = { falhou: e.message }; }
      const noYoutube = String(s.status).toLowerCase() === 'error' ? null : await youtube(cfg, x.quando);
      r = decidir({ buffer: s, noYoutube, minutos: (agora - Date.parse(x.quando)) / 60000 });
    }
    if (!r) continue;
    c.log('YouTube ' + x.pauta.id + ': ' + (r.ok ? 'no ar' : 'NÃO entrou — ' + r.problema));
    if (r.problema) { problemas.push(Object.assign(x, r)); continue; }
    x.pauta.youtube_conferido = { ts: agora.toISOString(), ok: true };
    salvar(x.pauta);
  }
  if (!problemas.length) return problemas;
  await avisar(mensagem(problemas));      // só marca como avisado DEPOIS de o aviso sair: se o Telegram cair, tenta na próxima
  for (const x of problemas) {
    x.pauta.youtube_conferido = { ts: agora.toISOString(), ok: false, motivo: String(x.problema).slice(0, 300) };
    salvar(x.pauta);
  }
  return problemas;
}

module.exports = { paraConferir, decidir, mensagem, conferir };
