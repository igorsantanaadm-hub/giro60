// 🗓️ Robô Giro 60 — CONFERÊNCIA DIÁRIA DO TOKEN DA META (21h37)
// 07/12/2026 (pedido do Igor: menos avisos): o resumo do dia NÃO é mais mandado no Telegram. Fica só a conferência do
// token da Meta, que avisa quando ele está inválido ou perto de vencer. A função resumo() continua aqui (testada),
// para voltar a mandar se o Igor quiser.

const c = require('./comum');
const ag = require('./agenda');

const ESTADOS = [
  ['aguardando', '🕐', 'esperando sua decisão'],
  ['aprovada', '⏳', 'em produção de vídeo'],
  ['com_video', '🎬', 'vídeo esperando sua aprovação'],
  ['video_aprovado', '✅', 'aprovado, esperando publicar ou agendar'],
];

const publicado = p => !!(p.redes && (p.redes.instagram || p.redes.facebook));

function resumo(pautas, cfg, agora = new Date()) {
  const hoje = c.dataBR(agora);
  const doDia = pautas.filter(p => p.categoria !== 'atemporal' && c.dataBR(new Date(p.criada_em)) === hoje);
  const l = ['🌙 Resumo do Giro 60 — ' + hoje];
  l.push('📰 Giros de hoje: ' + doDia.length + ' de ' + (ag.edicoes(cfg).length + (ag.edicaoViral(cfg, agora) ? 1 : 0)) + ' · no ar: ' + doDia.filter(publicado).length +
    ' · descartados: ' + doDia.filter(p => p.status === 'descartada').length);
  for (const p of doDia) {
    const estado = publicado(p) ? '🚀 no ar' : p.agendado ? '🕗 agendado para ' + ag.diaHoraBR(p.agendado) : p.status === 'descartada' ? '🗑 descartado'
      : (p.vence_em && Date.parse(p.vence_em) < agora.getTime()) ? '⌛ venceu sem publicar' : '… ' + p.status;
    l.push('• ' + p.id + ' (' + ((p.edicao && p.edicao.nome) || '?') + '): ' + estado);
  }
  // ainda valendo e parados em algum passo
  const abertos = pautas.filter(p => !publicado(p) && p.status !== 'descartada' && !(p.vence_em && Date.parse(p.vence_em) < agora.getTime()));
  const linhas = ESTADOS.map(([e, icone, texto]) => [abertos.filter(p => p.status === e).length, icone, texto]).filter(x => x[0]);
  if (linhas.length) { l.push(''); for (const [n, icone, texto] of linhas) l.push(icone + ' ' + n + ' ' + texto); }
  // aprovado há mais de 1 hora sem vídeo = a produção travou ou foi cancelada pelo GitHub
  const travadas = abertos.filter(p => p.status === 'aprovada' && !p.video && p.aprovada_em && agora - Date.parse(p.aprovada_em) > 3600000).map(p => p.id);
  if (travadas.length) l.push('⚠️ Aprovados há mais de 1 h e ainda sem vídeo: ' + travadas.join(', ') +
    '. Abra a aba Actions → "Produzir vídeo" → "Run workflow" (deixe o campo vazio).');
  const proxima = ag.proximaEdicao(cfg, agora);
  if (proxima) l.push('', '🗞️ Próxima edição: ' + proxima.nome + ' de ' + ag.diaHoraBR(proxima.publicar_em) + ' (o giro chega umas 2 h antes).');
  return l.join('\n');
}

// O token da Meta merece aviso? Inválido, ou vence em até DIAS_AVISO_TOKEN dias (puro, testável).
// Token que "nunca expira", ou que ainda tem mais tempo: silêncio.
const DIAS_AVISO_TOKEN = 14;
function avisarToken(v, agora = new Date()) {
  if (!v || !v.valido) return true;
  if (v.nunca || !v.vence_em) return false;
  return Date.parse(v.vence_em) - agora.getTime() <= DIAS_AVISO_TOKEN * 86400000;
}

async function principal() {
  try {
    // confere todo dia se o token da Meta ainda vale (lição do Sabia: venceu sem ninguém perceber até a publicação falhar)
    if (!process.env.META_TOKEN) { c.log('sem META_TOKEN: nada a conferir'); return; }
    const meta = require('./meta');
    const v = await meta.validadeToken();
    if (avisarToken(v)) await c.telegram('🔑 Robô Giro 60 — token da Meta\n' + meta.textoValidade(v));
    else c.log('token da Meta ok');
  } catch (e) {
    await c.avisarErro('conferência do token da Meta', e);
    process.exit(1);
  }
}

if (require.main === module) principal();
module.exports = { resumo, avisarToken, DIAS_AVISO_TOKEN };
