// 🤖 Robô Giro 60 — AGENTE REVISOR (decisão do Igor em 30/11/2026)
// Faz o trabalho de revisão do Igor: revisa a pauta, aprova, confere o vídeo, aprova e agenda no horário da edição.
//   pauta: junta os alertas das travas (código) e da revisão (IA) + uma leitura final de editor (IA).
//          Com problema, pede a correção ao robô (até "revisor_tentativas" vezes). Limpa → aprova. Sem conserto → chama o Igor.
//   vídeo: só código (checagem técnica). Problema → refaz 1 vez; continua → chama o Igor. Limpo → aprova.
//   agendamento: quem faz é o cliques.js (lá estão as chaves da Meta e do Buffer), no 📅 horário da edição.
// Modos (config.yml → revisor): "sozinho" faz tudo · "sombra" só diz o que faria, o Igor clica · "desligado" como antes.
// Quem guarda é o código: a IA só aponta problemas; quem decide aprovar é a regra abaixo (decidirPauta / decidirVideo).
const c = require('./comum');
const s = require('./servicos');
const P = require('./prompts');

const MODOS = ['sozinho', 'sombra', 'desligado'];
// sem a linha no config.yml (ou com valor errado), fica desligado: nunca aprova por engano
const modo = cfg => MODOS.includes(String((cfg || {}).revisor || '').trim()) ? String(cfg.revisor).trim() : 'desligado';

// alertas que reescrever o texto não conserta: aí é com o Igor
const SEM_CONSERTO = [/revisão automática não rodou/i, /leitura final do revisor não rodou/i];

// ------------------------------------------------------------------ decisão da pauta (pura, testável)
// tentativas = quantas correções o revisor já pediu nesta pauta.
// Devolve { acao: 'aprovar' } | { acao: 'ajustar', instrucao, motivos } | { acao: 'chamar', motivos }
function decidirPauta(pauta, tentativas, cfg, agora = new Date()) {
  if (pauta.vence_em && new Date(agora).getTime() > Date.parse(pauta.vence_em)) return { acao: 'chamar', motivos: ['o giro já venceu (notícia velha)'] };
  const motivos = [...new Set((pauta.alertas || []).concat((pauta.revisor && pauta.revisor.problemas) || []))];
  if (!motivos.length) return { acao: 'aprovar', motivos: [] };
  if (motivos.some(m => SEM_CONSERTO.some(re => re.test(m)))) return { acao: 'chamar', motivos };
  const maximo = modo(cfg) === 'sozinho' ? Number.isFinite(cfg.revisor_tentativas) ? cfg.revisor_tentativas : 2 : 0;   // em sombra, não mexe na pauta
  if (tentativas >= maximo) return { acao: 'chamar', motivos };
  return { acao: 'ajustar', motivos,
    instrucao: 'O revisor do canal achou estes problemas. Corrija TODOS, mudando só o texto (os fatos e as fontes não mudam):\n' +
      motivos.map(m => '- ' + m).join('\n') };
}

// ------------------------------------------------------------------ decisão do vídeo (pura, testável)
// res = resultado da produção ({ checagem: { problemas, duracao }, falhaAnimacao, semFoto })
// Devolve { acao: 'aprovar' } | { acao: 'refazer', motivos } | { acao: 'chamar', motivos }
function decidirVideo(pauta, res, cfg, agora = new Date()) {
  if (pauta.vence_em && new Date(agora).getTime() > Date.parse(pauta.vence_em)) return { acao: 'chamar', motivos: ['o giro já venceu (notícia velha)'] };
  const motivos = ((res.checagem && res.checagem.problemas) || []).slice();
  if (res.falhaAnimacao) motivos.push('a animação falhou e o vídeo saiu com telas paradas');
  if (!motivos.length) return { acao: 'aprovar', motivos: [] };
  const refeitos = (pauta.revisor_video && pauta.revisor_video.refeitos) || 0;
  if (modo(cfg) === 'sozinho' && refeitos < 1) return { acao: 'refazer', motivos };
  return { acao: 'chamar', motivos };
}

// ------------------------------------------------------------------ leitura final de editor (IA)
// O que o Igor olhava e as travas não pegam: título enganoso, tom, sensacionalismo, abertura fraca, português.
async function leituraFinal(cfg, pauta) {
  const { blocoNoticias } = require('./pautas');
  const k = pauta.roteiro || {};
  const texto = ['ABERTURA: "' + k.gancho_fala + '" | tela "' + k.gancho_tela + '"']
    .concat((k.cenas || []).map((x, i) => 'CENA ' + (i + 1) + ' (notícia ' + x.noticia + '): "' + x.fala + '" | tela "' + x.tela + '"'))
    .concat(['TÍTULO: ' + k.titulo, 'PERGUNTA: ' + k.pergunta, 'DESCRIÇÃO: ' + (k.descricao || '')]).join('\n');
  const schema = { type: 'OBJECT', properties: { problemas: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['problemas'] };
  try {
    const v = await s.gemini(cfg, P.REVISOR_FINAL, 'FATOS CHECADOS:\n' + blocoNoticias(pauta.noticias) + '\n\nROTEIRO:\n' + texto, schema, 0, 'Revisor');
    return (v.problemas || []).map(p => 'revisor: ' + String(p).slice(0, 200));
  } catch (e) {
    return ['leitura final do revisor não rodou (' + e.message.slice(0, 80) + ')'];
  }
}

// ------------------------------------------------------------------ o agente da pauta
// Revisa, corrige (reescrevendo pelo próprio robô) e decide. Grava tudo em pauta.revisor (fica no histórico do giro).
async function revisarPauta(cfg, pauta) {
  const { refazerRoteiro } = require('./pautas');
  let tentativas = 0;
  const passos = [];
  for (;;) {
    pauta.revisor = { modo: modo(cfg), problemas: await leituraFinal(cfg, pauta) };
    const d = decidirPauta(pauta, tentativas, cfg);
    passos.push(d.acao + (d.motivos.length ? ' (' + d.motivos.length + ' problema' + (d.motivos.length > 1 ? 's' : '') + ')' : ''));
    if (d.acao !== 'ajustar') {
      Object.assign(pauta.revisor, { decisao: d.acao, motivos: d.motivos, tentativas, passos, em: new Date().toISOString() });
      (pauta.historico = pauta.historico || []).push({ ts: pauta.revisor.em, acao: 'revisor: ' + d.acao + (tentativas ? ' depois de ' + tentativas + ' correção(ões)' : '') });
      c.log('revisor: ' + passos.join(' → '));
      return d;
    }
    tentativas++;
    c.log('revisor: corrigindo (' + tentativas + '): ' + d.motivos.join(' | ').slice(0, 300));
    await refazerRoteiro(cfg, pauta, d.instrucao);   // reescreve e roda de novo as travas e a revisão
  }
}

// texto curto para o Telegram
function textoDecisao(d, m) {
  const lista = (d.motivos || []).map(x => '• ' + x).join('\n');
  if (m === 'sombra') return '🤖 Revisor (modo sombra, você decide): ' + (d.acao === 'aprovar' ? 'eu APROVARIA.' : 'eu CHAMARIA você:\n' + lista);
  if (d.acao === 'aprovar') return '🤖 Revisor aprovou.';
  return '🤖 Revisor: preciso de você.\n' + lista;
}

module.exports = { MODOS, modo, decidirPauta, decidirVideo, leituraFinal, revisarPauta, textoDecisao };
