// 🤖 Robô Giro 60 — AGENTE REVISOR (decisão do Igor em 30/11/2026)
// Faz o trabalho de revisão do Igor: revisa a pauta, aprova, confere o vídeo, aprova e agenda no horário da edição.
//   pauta: junta os alertas das travas (código) e da revisão (IA) + uma leitura final de editor (IA).
//          Com problema, pede a correção ao robô (até "revisor_tentativas" vezes). Limpa → aprova. Sem conserto → chama o Igor.
//   vídeo: checagem técnica (código) + o revisor ASSISTE o vídeo (Gemini: imagem e som). Problema → troca as fotos ruins
//          e refaz 1 vez; continua → chama o Igor. Limpo → aprova. Se não conseguir assistir, não aprova às cegas: chama.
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
const NAO_ASSISTIU = /o revisor não conseguiu assistir/i;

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
// visao = o que o revisor viu assistindo ({ problemas, trocas }); null = não assistiu (só no teste sem internet)
// Devolve { acao: 'aprovar' } | { acao: 'refazer', motivos, trocas } | { acao: 'chamar', motivos }
function decidirVideo(pauta, res, cfg, agora = new Date(), visao = null) {
  if (pauta.vence_em && new Date(agora).getTime() > Date.parse(pauta.vence_em)) return { acao: 'chamar', motivos: ['o giro já venceu (notícia velha)'] };
  const motivos = ((res.checagem && res.checagem.problemas) || []).slice();
  if (res.falhaAnimacao) motivos.push('a animação falhou e o vídeo saiu com telas paradas');
  const trocas = (visao && visao.trocas) || [];
  if (visao) motivos.push(...(visao.problemas || []));
  if (!motivos.length) return { acao: 'aprovar', motivos: [] };
  if (motivos.some(m => NAO_ASSISTIU.test(m))) return { acao: 'chamar', motivos };
  const refeitos = (pauta.revisor_video && pauta.revisor_video.refeitos) || 0;
  if (modo(cfg) === 'sozinho' && refeitos < 1) return { acao: 'refazer', motivos, trocas };
  return { acao: 'chamar', motivos };
}

// Em que segundo começa cada parte do vídeo (puro, testável): ajuda a IA a saber de qual notícia é cada imagem
function linhaDoTempo(segs, roteiro) {
  const partes = [];
  let t = 0;
  for (const s of segs || []) {
    const rotulo = s.tipo === 'gancho' ? 'ABERTURA (imagem da notícia ' + (((roteiro.cenas || [])[0] || {}).noticia || 1) + ')'
      : s.tipo === 'fechamento' ? 'FECHAMENTO' : 'NOTÍCIA ' + (s.cena + 1);
    const ultima = partes[partes.length - 1];
    if (ultima && ultima.rotulo === rotulo) ultima.fim = t + s.duracao;
    else partes.push({ rotulo, inicio: t, fim: t + s.duracao });
    t += s.duracao;
  }
  return partes.map(p => p.rotulo + ': ' + p.inicio.toFixed(0) + 's a ' + p.fim.toFixed(0) + 's');
}

// ------------------------------------------------------------------ o revisor ASSISTE o vídeo (IA)
// Sobe o MP4 para o Gemini (grátis, mesma chave), pede a opinião de editor e apaga o arquivo.
// Falhou (cota, rede, Google fora)? Devolve um problema "não conseguiu assistir": decidirVideo então chama o Igor.
async function assistirVideo(cfg, pauta, mp4, segs) {
  const { blocoNoticias } = require('./pautas');
  const k = pauta.roteiro || {};
  const pedido = ['FATOS CHECADOS:', blocoNoticias(pauta.noticias), '', 'ROTEIRO:',
    'ABERTURA: "' + k.gancho_fala + '" | tela "' + k.gancho_tela + '"']
    .concat((k.cenas || []).map((x, i) => 'NOTÍCIA ' + (i + 1) + ': "' + x.fala + '" | tela "' + x.tela + '"' + (x.destaque ? ' | destaque "' + x.destaque + '"' : '')))
    .concat(['', 'LINHA DO TEMPO:'], linhaDoTempo(segs, k)).join('\n');
  const schema = { type: 'OBJECT', properties: {
    problemas: { type: 'ARRAY', items: { type: 'STRING' } },
    trocar_imagem: { type: 'ARRAY', items: { type: 'OBJECT', properties: { noticia: { type: 'INTEGER' }, termos: { type: 'STRING' } }, required: ['noticia', 'termos'] } },
  }, required: ['problemas', 'trocar_imagem'] };
  let arquivo = null;
  try {
    arquivo = await s.enviarArquivo(mp4, 'video/mp4', pauta.id + '.mp4');
    const v = await s.gemini(cfg, P.REVISOR_VIDEO, pedido, schema, 0, 'Revisor do vídeo', [arquivo]);
    const total = (k.cenas || []).length;
    return { problemas: (v.problemas || []).map(p => 'no vídeo: ' + String(p).slice(0, 200)),
      trocas: (v.trocar_imagem || []).filter(x => x.noticia >= 1 && x.noticia <= total && String(x.termos || '').trim())
        .map(x => ({ cena: x.noticia, termos: String(x.termos).trim().slice(0, 120) })) };
  } catch (e) {
    return { problemas: ['o revisor não conseguiu assistir o vídeo (' + e.message.slice(0, 120) + ')'], trocas: [] };
  } finally { if (arquivo) await s.apagarArquivo(arquivo); }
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

module.exports = { MODOS, modo, decidirPauta, decidirVideo, linhaDoTempo, assistirVideo, leituraFinal, revisarPauta, textoDecisao };
