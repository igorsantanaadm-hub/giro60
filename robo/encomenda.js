// 📰 Robô Giro 60 — NOTÍCIA SOB ENCOMENDA (/pauta)
// Você manda uma notícia (pelo /pauta no Telegram ou pelo "Run workflow" do GitHub) e ela vira NOTÍCIA OBRIGATÓRIA
// do próximo giro. Ela passa pela MESMA busca e checagem das notícias do robô (pautas.js): a checagem nunca afrouxa.
//   passou      → fica guardada em dados/pedidos/<id>.json; a próxima rodada de pautas põe no giro, na posição do impacto
//   não passou  → o robô explica o motivo no Telegram e ela não entra
// Notícia estraga: o pedido vale `pedido_validade_horas` (config.yml) a partir da hora do pedido; depois, não entra mais.
//
// Roda em dois tempos (workflow "Notícia sob encomenda"):
//   node robo/encomenda.js           → checa e grava dados/pedidos/<id>.json
//   (o workflow salva no GitHub)
//   node robo/encomenda.js --avisar  → conta no Telegram se passou. Só depois de salvar: o "entra no próximo giro" é verdade.
const fs = require('fs');
const path = require('path');
const c = require('./comum');
// Vigia de riscos (10/12/2026): a encomenda roda fora da fila "dados" e não salva a pasta dados/; por isso não
// grava dados/cotas.json (senão o arquivo ficaria alterado no meio do git pull). O gasto dela não entra na conta.
if (require.main === module) require('./cotas').CONFIG.ligado = false;   // só quando a encomenda é o programa (cliques e pautas também carregam este arquivo)
const r = require('./regras');
const s = require('./servicos');
const P = require('./prompts');
const ag = require('./agenda');
const pautas = require('./pautas');

const LIMITE = 1000;   // tamanho máximo do pedido (caracteres)
const validade = cfg => cfg.pedido_validade_horas || 24;
// quem está rodando agora (para o --avisar achar só os pedidos desta execução)
const EXECUCAO = () => process.env.GITHUB_RUN_ID || 'local';

// Limpa o texto do pedido. Devolve '' se não sobrou nada.
function limparPedido(texto) {
  return String(texto || '').replace(/\s+/g, ' ').trim().slice(0, LIMITE);
}

// ------------------------------------------------------------------ arquivos (um por pedido, em dados/pedidos)
function lerPedidos() {
  if (!fs.existsSync(c.ARQ.pedidos)) return [];
  return fs.readdirSync(c.ARQ.pedidos).filter(a => a.endsWith('.json')).sort()
    .map(a => c.lerJson(path.join(c.ARQ.pedidos, a), null)).filter(Boolean);
}
const salvarPedido = p => c.salvarJson(path.join(c.ARQ.pedidos, p.id + '.json'), p);

// Um pedido novo, ainda sem checagem. ID: P<AAMMDD>-<hhmm> (hora de Brasília); se já existir, ganha -2, -3...
function novoPedido(texto, origem, agora = new Date(), cfg = {}, existentes = lerPedidos().map(p => p.id)) {
  const h = c.partesBR(agora);
  const base = 'P' + c.novoId(0, agora).slice(1, 7) + '-' + String(h.hora).padStart(2, '0') + String(h.minuto).padStart(2, '0');
  let id = base;
  for (let i = 2; existentes.includes(id); i++) id = base + '-' + i;
  return { id, pedido: texto, origem: origem || 'github', pedida_em: agora.toISOString(),
    vence_em: new Date(agora.getTime() + validade(cfg) * 3600000).toISOString(), status: 'pendente' };
}

// Quando o /pauta não consegue chamar o workflow: guarda sem checagem; a próxima rodada de pautas checa.
function guardarPendente(texto, origem) {
  const ped = novoPedido(texto, origem, new Date(), c.lerConfig());
  salvarPedido(ped);
  return ped;
}

// ------------------------------------------------------------------ regras puras (testáveis sem internet)
// Já entrou num giro? (está nas notícias, ou foi cortada pelo editor, de um giro que não foi descartado)
// Giro descartado não conta: o pedido volta a valer para o próximo.
function pedidoUsado(id, listaPautas) {
  return listaPautas.some(p => p.status !== 'descartada' && (p.noticias || []).concat(p.cortadas || []).some(n => n.pedido === id));
}

// Pedidos que entram no próximo giro: checados, ainda não estragaram e ainda não foram usados. Mais antigos primeiro.
function pedidosValidos(pedidos, listaPautas, agora = new Date()) {
  return pedidos.filter(p => p.status === 'checada' && p.noticia && Date.parse(p.vence_em) > agora.getTime() && !pedidoUsado(p.id, listaPautas))
    .sort((a, b) => Date.parse(a.pedida_em) - Date.parse(b.pedida_em));
}

// Qual giro vai levar o pedido: o da próxima rodada; se o giro dela já saiu, o da edição seguinte
function proximoGiro(cfg, listaPautas, agora = new Date()) {
  let e = ag.proximaEdicao(cfg, agora);
  if (e && pautas.jaTemGiro(listaPautas, e)) e = ag.proximaEdicao(cfg, new Date(Date.parse(e.publicar_em)));
  return e;
}

// Mensagem do Telegram com o resultado da checagem
function textoResultado(ped, edicao, repetido) {
  const l = ['📝 Notícia sob encomenda (' + ped.id + '): "' + ped.pedido.slice(0, 200) + '"'];
  if (ped.status === 'checada') {
    const k = ped.noticia.checagem;
    l.push('✅ Passou na checagem: ' + k.fato_central);
    l.push('📚 ' + r.fontesUsadas(k, ped.noticia.fontes).map(f => r.nomeVeiculo(f.dominio)).join(', '));
    l.push('🗞️ Entra no próximo giro' + (edicao ? ' (edição da ' + edicao.nome + ', ' + ag.diaHoraBR(edicao.publicar_em) + ')' : '') +
      ', na posição que o impacto mandar. O editor ainda pode cortar se achar problema no texto (você recebe o motivo).');
    l.push('⏳ Vale até ' + ag.diaHoraBR(ped.vence_em) + '; se não entrar até lá, vira notícia velha e fica de fora.');
    if (repetido) l.push('⚠️ Assunto parecido já saiu num giro recente; entra mesmo assim porque você pediu.');
  } else {
    l.push('❌ Não passou na checagem, então NÃO entra no giro.');
    if (ped.fato) l.push('Fato testado: ' + ped.fato);
    l.push('Motivo: ' + (ped.motivo || 'sem motivo registrado'));
    if (ped.ressalvas) l.push('O que as fontes dizem: ' + ped.ressalvas);
    l.push('Se quiser, mande de novo com o fato do jeito que as fontes sustentam (nome, número, lugar).');
  }
  return l.join('\n');
}

// ------------------------------------------------------------------ busca e checagem (as mesmas da rodada)
// A IA transforma o seu texto numa manchete no formato da triagem
async function virarManchete(cfg, texto) {
  const schema = { type: 'OBJECT', properties: {
    titulo: { type: 'STRING' }, assunto: { type: 'STRING' }, editoria: { type: 'STRING', enum: cfg.editorias }, violencia: { type: 'BOOLEAN' },
  }, required: ['titulo', 'assunto', 'editoria', 'violencia'] };
  const x = await s.gemini(cfg, P.ENCOMENDA, 'EDITORIAS: ' + cfg.editorias.join(', ') + '\nPEDIDO DO DONO DO CANAL: ' + texto, schema, 0.2, 'Encomenda');
  const titulo = String(x.titulo || texto).slice(0, 200);
  return { titulo, assunto: x.assunto || titulo, editoria: x.editoria || '', violencia: !!x.violencia, nota: 10, veiculo: 'pedido do dono do canal', link: '' };
}

// Busca e checa pelo MESMO caminho das notícias do robô. Muda o pedido: 'checada' (com a notícia pronta para o giro)
// ou 'barrada' (com o motivo). Erro de IA ou de busca sobe (o pedido continua 'pendente').
async function checarPedido(cfg, ped) {
  const x = await virarManchete(cfg, ped.pedido);
  Object.assign(ped, { manchete: x.titulo, assunto: x.assunto, editoria: x.editoria, checada_em: new Date().toISOString() });
  c.log('pedido ' + ped.id + ' → ' + x.titulo + ' [' + x.editoria + ']');
  const fontes = await pautas.pesquisarNoticia(cfg, x);
  if (!fontes.length) return Object.assign(ped, { status: 'barrada', motivo: 'não achei matéria sobre esse fato em nenhum veículo' });
  const k = await pautas.checar(cfg, x, fontes);
  if (k.veredito !== 'PASSA') return Object.assign(ped, { status: 'barrada', motivo: k.motivo, fato: k.fato_central, ressalvas: k.ressalvas });
  // no giro, a notícia leva o 1º veículo encontrado (como as manchetes do RSS), não o "pedido do dono"
  x.veiculo = r.nomeVeiculo(fontes[0].dominio);
  x.link = fontes[0].url;
  return Object.assign(ped, { status: 'checada', motivo: '', noticia: pautas.noticiaAprovada(x, k, fontes) });
}

const jaSaiu = (cfg, ped) => pautas.assuntosUsados(cfg).some(u => r.mesmoAssunto(ped.assunto + ' ' + ped.manchete, u));
async function avisar(texto) { try { await c.telegram(texto); } catch (e) { c.log('não consegui avisar no Telegram: ' + e.message); } }

// ------------------------------------------------------------------ na rodada de pautas (chamado por pautas.js)
// Checa os pedidos guardados sem checagem, avisa os que estragaram sem entrar e devolve os que entram neste giro.
async function pedidosDoGiro(cfg, listaPautas, agora = new Date()) {
  const todos = lerPedidos();
  for (const p of todos) {
    if (p.status === 'barrada' || p.avisado_vencido || pedidoUsado(p.id, listaPautas)) continue;
    if (Date.parse(p.vence_em) <= agora.getTime()) {
      p.avisado_vencido = agora.toISOString();
      salvarPedido(p);
      await avisar('📝 A notícia que você pediu (' + p.id + ': "' + p.pedido.slice(0, 120) + '") estragou antes de entrar num giro e ficou de fora.');
      continue;
    }
    if (p.status !== 'pendente') continue;
    try { await checarPedido(cfg, p); }
    catch (e) { c.log('pedido ' + p.id + ' não deu para checar agora (' + e.message.slice(0, 100) + '); fica para a próxima rodada'); continue; }
    salvarPedido(p);
    if (p.status === 'barrada') await avisar(textoResultado(p));
  }
  return pedidosValidos(todos, listaPautas, agora);
}

// ------------------------------------------------------------------ 1º tempo: checar e guardar
async function principal() {
  const cfg = c.lerConfig();
  const texto = limparPedido(process.env.PAUTA);
  if (!texto) { await c.telegram('⚠️ Notícia sob encomenda: o pedido veio vazio. Ex.: /pauta Copom decide hoje a taxa de juros'); return; }
  const ped = Object.assign(novoPedido(texto, process.env.ORIGEM, new Date(), cfg), { execucao: EXECUCAO() });
  c.log('pedido ' + ped.id + ': ' + texto);
  try {
    await checarPedido(cfg, ped);
  } catch (e) {
    // IA ou busca fora do ar: o pedido não se perde. Fica guardado sem checagem e a próxima rodada de pautas checa.
    ped.status = 'pendente';
    salvarPedido(ped);
    await c.avisarErro('notícia sob encomenda — checagem', new Error(e.message + '\n📝 Guardei o pedido ' + ped.id +
      '; a próxima rodada de pautas checa de novo e, se passar, põe no giro.'));
    process.exitCode = 1;
    return;
  }
  salvarPedido(ped);
  c.log('pedido ' + ped.id + ': ' + ped.status + (ped.motivo ? ' (' + ped.motivo + ')' : '') + '; o aviso vai depois de salvar no GitHub');
}

// ------------------------------------------------------------------ 2º tempo: contar no Telegram
async function avisarResultado() {
  const cfg = c.lerConfig();
  const lista = pautas.lerPautas();
  for (const p of lerPedidos().filter(x => x.execucao === EXECUCAO() && x.status !== 'pendente')) {
    await c.telegram(textoResultado(p, proximoGiro(cfg, lista), p.status === 'checada' && jaSaiu(cfg, p)));
  }
}

if (require.main === module) (process.argv.includes('--avisar') ? avisarResultado() : principal())
  .catch(async e => { await c.avisarErro('notícia sob encomenda', e); process.exitCode = 1; });
module.exports = { LIMITE, limparPedido, novoPedido, guardarPendente, lerPedidos, pedidoUsado, pedidosValidos, proximoGiro,
  textoResultado, checarPedido, pedidosDoGiro };
