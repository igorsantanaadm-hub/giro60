// 📰 Robô Giro 60 — PAUTA DA EDIÇÃO
// Duas vezes por dia (5h37 para a edição da manhã, 15h37 para a da noite):
// jornais (RSS) → triagem pela IA → checagem de cada notícia em 2 veículos → roteiro do giro de 60 s → revisão → Telegram.
// Nada é publicado: o giro só chega para você aprovar.
// Notícias pedidas pelo /pauta (robo/encomenda.js), já checadas e ainda válidas, entram OBRIGATORIAMENTE no giro.
const fs = require('fs');
const path = require('path');
const c = require('./comum');
const r = require('./regras');
const dt = require('./datas');   // notícia velha não entra (01/01/2027)
const s = require('./servicos');
const P = require('./prompts');
const ag = require('./agenda');

const ICONE = { 'CONFIRMADO': '✅', 'FONTE ÚNICA': '🟡', 'DIVERGENTE': '⚠️', 'NÃO ENCONTRADO': '❔' };
const NUM = ['0️⃣', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];

// ------------------------------------------------------------------ memória: assuntos que já foram ao ar
// Vêm do temas.jsonl (notícias que entraram num giro nas últimas X horas).
function assuntosUsados(cfg, agora = Date.now()) {
  const limite = agora - (cfg.memoria_horas || 30) * 3600000;
  return c.lerJsonl(c.ARQ.temas).filter(t => t.status === 'no_giro' && Date.parse(t.data) >= limite).map(t => t.assunto + ' ' + (t.manchete || ''));
}

// Já existe giro desta edição? (se o robô rodar de novo, não repete)
function lerPautas() {
  if (!fs.existsSync(c.ARQ.pautas)) return [];
  return fs.readdirSync(c.ARQ.pautas).filter(a => a.endsWith('.json')).map(a => c.lerJson(path.join(c.ARQ.pautas, a), null)).filter(Boolean);
}
const jaTemGiro = (pautas, edicao) => pautas.some(p => p.edicao && p.edicao.publicar_em === edicao.publicar_em && p.status !== 'descartada');

// Próximo número de pauta do dia
function proximoNumero(agora = new Date()) {
  const prefixo = c.novoId(0, agora).replace(/-0$/, '-');
  let maior = 0;
  if (fs.existsSync(c.ARQ.pautas)) for (const a of fs.readdirSync(c.ARQ.pautas)) {
    if (a.startsWith(prefixo)) maior = Math.max(maior, parseInt(a.slice(prefixo.length), 10) || 0);
  }
  return maior + 1;
}

// ------------------------------------------------------------------ 1. coleta
async function coletar(cfg, usados, agora = Date.now()) {
  const limite = agora - (cfg.janela_horas || 14) * 3600000;
  const falhas = [];
  // um feed a cada 1,5 s (todos ao mesmo tempo, o Google News recusa com 429)
  const porFonte = await Promise.all((cfg.fontes || []).map(async (f, i) => {
    await c.dormir(i * 1500);
    try { return (await s.lerFeed(f)).sort((a, b) => b.data - a.data); } catch (e) { falhas.push(f.nome + ' (' + e.message + ')'); return []; }
  }));
  // rodízio entre os feeds: um feed com 100 notícias regionais não pode tomar todas as vagas da triagem
  const todas = r.intercalar(porFonte);
  const kUsados = usados.map(u => r.chaves(u));
  const vistos = new Set(), candidatos = [];
  let repetidas = 0, foraDoTempo = 0, naoNoticia = 0;
  for (const n of todas) {
    const chave = r.norm(n.titulo).slice(0, 70);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    if (n.data < limite) { foraDoTempo++; continue; }
    if (dt.velha(n, cfg.materia_maximo_dias || 15, agora)) { foraDoTempo++; continue; }   // data escrita no título ou no endereço (01/01/2027)
    if (r.naoENoticia(n.titulo)) { naoNoticia++; continue; }
    if (kUsados.some(u => r.mesmoAssunto(r.chaves(n.titulo), u))) { repetidas++; continue; }
    candidatos.push(n);
    if (candidatos.length >= (cfg.max_candidatos || 120)) break;
  }
  candidatos.forEach((x, i) => { x.id = i + 1; });
  c.log('manchetes lidas: ' + todas.length + ' | candidatas: ' + candidatos.length + ' | já usadas: ' + repetidas +
    ' | velhas: ' + foraDoTempo + ' | não-notícia: ' + naoNoticia + ' | feeds com falha: ' + (falhas.join(', ') || 'nenhum'));
  return { candidatos, falhas, lidas: todas.length };
}

// ------------------------------------------------------------------ 2. triagem
async function triagem(cfg, candidatos, usados, sistema = P.TRIAGEM) {   // sistema: P.TRIAGEM_VIRAL na checagem do viral
  const schema = { type: 'OBJECT', properties: { itens: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    id: { type: 'INTEGER' }, nota: { type: 'INTEGER' }, assunto: { type: 'STRING' }, editoria: { type: 'STRING', enum: cfg.editorias },
    violencia: { type: 'BOOLEAN' },
  }, required: ['id', 'nota', 'assunto', 'editoria', 'violencia'] } } }, required: ['itens'] };
  const rendeu = require('fabrica/robos/aprender').licoesDoRobo(c, 'tema', { ativo: cfg.aprender !== false });   // o que o público mais viu: só desempata
  const notas = new Map();
  const LOTE = 60;
  let lotes = 0, falhas = 0;
  for (let i = 0; i < candidatos.length; i += LOTE) {
    const parte = candidatos.slice(i, i + LOTE); lotes++;
    const pedido = 'EDITORIAS: ' + cfg.editorias.join(', ') +
      (usados.length ? '\n\nASSUNTOS JÁ USADOS NOS ÚLTIMOS GIROS:\n' + usados.slice(-40).map(u => '- ' + u.slice(0, 140)).join('\n') : '') +
      rendeu +
      '\n\nMANCHETES:\n' + parte.map(x => '[' + x.id + '] (' + x.veiculo + ') ' + x.titulo).join('\n');
    try {
      const resp = await s.gemini(cfg, sistema, pedido, schema, 0.2, 'Triagem ' + lotes);
      for (const x of resp.itens || []) if (parte.some(p => p.id === Number(x.id))) notas.set(Number(x.id), x);
    } catch (e) { falhas++; c.log('triagem do lote ' + lotes + ' falhou: ' + e.message); }
  }
  if (lotes && falhas === lotes) throw new Error('a triagem falhou em todos os lotes (a IA não respondeu). Não é falta de notícia: rode de novo mais tarde.');
  // ordena por nota (empate: a mais recente) e fica com 1 manchete por assunto
  const ordenadas = candidatos.filter(x => notas.has(x.id)).map(x => Object.assign(x, {
    nota: Number(notas.get(x.id).nota) || 0, assunto: notas.get(x.id).assunto || x.titulo, editoria: notas.get(x.id).editoria || '', violencia: !!notas.get(x.id).violencia,
  })).filter(x => x.nota >= 5).sort((a, b) => b.nota - a.nota || b.data - a.data);
  const escolhidas = [];
  for (const x of ordenadas) {
    if (escolhidas.some(e => r.mesmoAssunto(e.assunto + ' ' + e.titulo, x.assunto + ' ' + x.titulo))) continue;
    escolhidas.push(x);
  }
  c.log('triagem: ' + notas.size + ' com nota, ' + ordenadas.length + ' com nota ≥ 5, ' + escolhidas.length + ' assuntos diferentes');
  return escolhidas;
}

// Ordem de checagem: primeiro as que equilibram as editorias (até 2 de cada), depois o resto
function ordemDeChecagem(escolhidas, limite) {
  // e só 1 de violência na frente (o giro só usa 1; checar outras gasta crédito à toa)
  const conta = {}, primeiro = [], depois = [];
  let violentas = 0;
  for (const x of escolhidas) {
    const ed = r.norm(x.editoria) || 'outras';
    if ((conta[ed] || 0) < 2 && !(x.violencia && violentas >= 1)) { conta[ed] = (conta[ed] || 0) + 1; if (x.violencia) violentas++; primeiro.push(x); }
    else depois.push(x);
  }
  return primeiro.concat(depois).slice(0, limite);
}

// ------------------------------------------------------------------ 3. pesquisa e checagem de cada notícia
async function pesquisarNoticia(cfg, x) {
  // 01/01/2027 (robo/datas.js): matéria antiga que o buscador entrega com data de hoje não entra
  const novas = l => cfg.atemporal ? l : dt.semVelhas(l, cfg.materia_maximo_dias || 15);
  let lista = r.relevantes(await s.pesquisar(x.assunto || x.titulo, cfg), x.titulo + ' ' + x.assunto);
  if (new Set(lista.map(f => r.grupoSite(f.dominio))).size < 2) {
    c.log('  busca fraca (' + lista.length + ' relevantes), tentando com a manchete');
    const urls = new Set(lista.map(f => f.url));
    lista = lista.concat(r.relevantes(await s.pesquisar(x.titulo, cfg).catch(() => []), x.titulo).filter(f => !urls.has(f.url)));
  }
  // menos de 2 veículos reconhecidos? manchetes do mesmo fato no Google News (grátis): 1 por grupo de veículo,
  // reconhecidos primeiro, sem repetir grupo que já está na lista. Elas vêm DEPOIS das matérias com texto.
  lista = novas(lista);
  const reconhecidos = l => new Set(l.filter(f => r.ehReconhecido(f.dominio, cfg.veiculos_extras)).map(f => r.grupoSite(f.dominio))).size;
  lista = lista.slice(0, 5);
  if (reconhecidos(lista) < 2) {
    const brutos = await s.buscarManchetes(x.titulo);
    const grupos = new Set(lista.map(f => r.grupoSite(f.dominio)));
    const extra = r.relevantes(novas(brutos), x.titulo + ' ' + x.assunto)
      .sort((a, b) => r.ehReconhecido(b.dominio, cfg.veiculos_extras) - r.ehReconhecido(a.dominio, cfg.veiculos_extras))
      .filter(f => { const g = r.grupoSite(f.dominio); if (grupos.has(g)) return false; grupos.add(g); return true; }).slice(0, 4);
    c.log('  Google News: ' + brutos.length + ' manchete(s), ' + extra.length + ' de outros veículos (' + extra.map(f => r.nomeVeiculo(f.dominio)).join(', ') + ')');
    lista = lista.concat(extra);
  }
  // as primeiras com texto completo, as outras só com o trecho (economiza IA)
  return lista.slice(0, 9).map((f, i) => Object.assign(f, { n: i + 1, completo: i < (cfg.materias_texto_completo || 3) ? f.completo : '' }));
}

async function checar(cfg, x, fontes) {
  const pautas = cfg.atemporal ? [] : lerPautas(), ja = dt.jaNoCanal(pautas, (x.assunto || '') + ' ' + x.titulo, dt.parecido(r));
  const texto = fontes.map(f => '[' + f.n + '] ' + (r.ehOficial(f.dominio) ? 'OFICIAL ' : '') + (f.manchete ? 'SÓ MANCHETE ' : '') + f.dominio +
    (f.data ? ' (' + f.data + ')' : '') + ' — ' + f.titulo + (f.manchete ? '' : '\n' + (f.completo || f.trecho))).join('\n\n');
  const schema = { type: 'OBJECT', properties: {
    afirmacoes: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      texto: { type: 'STRING' }, status: { type: 'STRING', enum: r.STATUS }, fontes: { type: 'ARRAY', items: { type: 'INTEGER' } },
    }, required: ['texto', 'status', 'fontes'] } },
    fato_central: { type: 'STRING' }, ressalvas: { type: 'STRING' }, lados: { type: 'STRING' }, data_do_fato: { type: 'STRING' },
    veredito: { type: 'STRING', enum: ['PASSA', 'NÃO PUBLICAR'] }, motivo: { type: 'STRING' },
  }, required: ['afirmacoes', 'fato_central', 'ressalvas', 'lados', 'data_do_fato', 'veredito', 'motivo'] };
  const pedido = 'HOJE: ' + c.dataBR() + '\nMANCHETE: ' + x.titulo + ' (' + x.veiculo + ')\nAssunto: ' + x.assunto + '\n\nMATÉRIAS ENCONTRADAS:\n' + texto + (cfg.atemporal ? '' : dt.pedidoDatas(ja));
  const k = r.aplicarRegras(await s.gemini(cfg, cfg.atemporal ? P.CHECAGEM_ATEMPORAL : P.CHECAGEM, pedido, schema, 0.1, 'Checagem'), fontes, cfg.veiculos_extras || [],
    cfg.veiculos_reconhecidos_minimo != null ? cfg.veiculos_reconhecidos_minimo : 1, cfg.fontes_unicas_confiaveis || []);
  // fato velho ou já contado não passa, mesmo que a IA aprove (01/01/2027: o penta do Palmeiras, de 06/12, saiu no giro de 01/01)
  if (!cfg.atemporal && k.veredito === 'PASSA') {
    const repetido = !cfg.fato_repetido ? null : dt.jaContado(k.fato_central, dt.jaNoCanal(pautas, '', null, { maximo: 400, antesDe: Date.now() - 2 * 86400000 }), r.chaves, cfg.fato_repetido || 0.8);
    const motivo = dt.fatoVelho(k.data_do_fato, cfg.fato_maximo_dias || 10) ? 'fato velho (' + k.data_do_fato + ')' : repetido ? 'o canal já contou este fato em ' + repetido.pauta : '';
    if (motivo) { k.veredito = 'NÃO PUBLICAR'; k.motivo = motivo + '. ' + (k.motivo || ''); }
  }
  return k;
}

// Notícia aprovada na checagem, no formato que o giro guarda (o mesmo para a rodada e para o /pauta)
function noticiaAprovada(x, checagem, fontes) {
  return { manchete: x.titulo, veiculo: x.veiculo, link: x.link, assunto: x.assunto, editoria: x.editoria, nota: x.nota, violencia: !!x.violencia, checagem,
    fontes: fontes.map(({ n, titulo, url, dominio, data, trecho, completo, manchete }) => ({ n, titulo, url, dominio, data, trecho, completo, manchete: !!manchete })) };
}

// ------------------------------------------------------------------ 4. roteiro do giro
function blocoNoticias(noticias) {
  return noticias.map(n => {
    const k = n.checagem;
    return 'NOTÍCIA ' + n.n + ' [' + n.editoria + ']: ' + k.fato_central +
      '\nConfirmado:\n' + k.afirmacoes.filter(a => a.status === 'CONFIRMADO').map(a => '- ' + a.texto).join('\n') +
      (k.ressalvas ? '\nRessalvas (não afirme o contrário): ' + k.ressalvas : '') +
      (k.lados ? '\nLados registrados: ' + k.lados : '') + (k.data_do_fato ? '\nQuando: ' + k.data_do_fato : '');
  }).join('\n\n');
}

async function escrever(cfg, noticias, edicao, extra) {
  if (edicao && edicao.curto) extra = ['VÍDEO CURTO: conte UMA notícia só, a mais forte para o público geral, em uma cena. A fala da cena tem de 30 a 45 palavras: ' +
    'o que aconteceu, o dado principal e o que muda. Não cite as outras notícias.', extra].filter(Boolean).join('\n\n');
  if (edicao && edicao.formato === 'atemporal') return require('./atemporal').escreverAtemporal(r.cfgDoFormato(cfg, edicao), noticias, extra);
  if (edicao && edicao.formato === 'viral') return escreverViral(r.cfgDoFormato(cfg, edicao), noticias, extra);
  const schema = { type: 'OBJECT', properties: {
    gancho_fala: { type: 'STRING' }, gancho_tela: { type: 'STRING' },
    cenas: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      noticia: { type: 'INTEGER' }, fala: { type: 'STRING' }, tela: { type: 'STRING' }, editoria: { type: 'STRING' },
      destaque: { type: 'STRING' }, contexto: { type: 'STRING' }, imagens: { type: 'ARRAY', items: { type: 'STRING' } }, imagem_ia: { type: 'STRING' }, imagem_mostra: { type: 'STRING' }, imagem_evita: { type: 'STRING' },
    }, required: ['noticia', 'fala', 'tela', 'editoria', 'destaque', 'imagens', 'imagem_ia', 'imagem_mostra', 'imagem_evita'] } },
    titulo: { type: 'STRING' }, descricao: { type: 'STRING' }, pergunta: { type: 'STRING' }, hashtags: { type: 'ARRAY', items: { type: 'STRING' } },
  }, required: ['gancho_fala', 'gancho_tela', 'cenas', 'titulo', 'descricao', 'pergunta', 'hashtags'] };
  const serie = r.serieDaEdicao(edicao && edicao.nome);
  // notícias pedidas pelo Igor (/pauta): têm que entrar; a posição é a do impacto, como as outras
  const pedidas = noticias.filter(n => n.pedido).map(n => n.n);
  const edsCartao = Array.isArray(cfg.cartoes) ? cfg.cartoes : Object.keys(cfg.cartoes || {});
  const pedido = 'SÉRIE: ' + serie.nome + ' de ' + c.dataBR(edicao ? new Date(edicao.publicar_em) : new Date()) +
    '\nFECHAMENTO FIXO (já incluído pelo sistema, conte no tempo): "' + serie.fala + '"\n\n' + blocoNoticias(noticias) +
    (pedidas.length ? '\n\nOBRIGATÓRIAS (pedidas pelo dono do canal): notícia(s) ' + pedidas.join(', ') +
      '. Cada uma TEM que ter a sua cena; a posição é a do impacto, como as outras.' : '') +
    // cartões (07/12/2026): nessas editorias a tela não tem foto; o destaque é obrigatório
    (edsCartao.length ? '\n\nCARTÃO (tela sem foto, com o destaque grande): editorias ' + edsCartao.join(', ') +
      '. Nessas cenas, destaque e contexto são obrigatórios.' : '') + require('fabrica/robos/aprender').licoesDoRobo(c, 'abertura', { ativo: cfg.aprender !== false }) + (extra ? '\n\n' + extra : '');
  const nmax = Math.min(noticias.length, cfg.noticias_por_giro || 5);
  const sistema = P.ROTEIRO.replace('{MIN}', cfg.duracao_min_seg || 30).replace('{MAX}', cfg.duracao_max_seg || 75)
    .replace('{NMIN}', Math.min(cfg.noticias_minimo || 3, nmax)).replace('{NMAX}', nmax);
  let k = arrumarRoteiro(await s.gemini(cfg, sistema, pedido, schema, 0.6, 'Roteiro'), noticias, serie);
  // quem guarda é o código: a IA deixou uma pedida de fora? pede de novo, uma vez
  const faltam = pedidasFora(k, noticias);
  if (faltam.length) {
    c.log('roteiro deixou de fora a(s) notícia(s) pedida(s) ' + faltam.join(', ') + ': pedindo de novo');
    k = arrumarRoteiro(await s.gemini(cfg, sistema, pedido + '\n\nATENÇÃO: o roteiro anterior deixou de fora a(s) notícia(s) obrigatória(s) ' +
      faltam.join(', ') + '. Inclua todas as obrigatórias.', schema, 0.6, 'Roteiro'), noticias, serie);
  }
  return k;
}

// 🔎 Checagem do que viralizou (15/12/2026): a IA escolhe 1 das notícias checadas e conta em 4 capítulos
async function escreverViral(cfg, noticias, extra) {
  const capitulo = { type: 'OBJECT', properties: { fala: { type: 'STRING' }, tela: { type: 'STRING' }, destaque: { type: 'STRING' },
    contexto: { type: 'STRING' }, imagens: { type: 'ARRAY', items: { type: 'STRING' } }, imagem_ia: { type: 'STRING' }, imagem_mostra: { type: 'STRING' }, imagem_evita: { type: 'STRING' } },
    required: ['fala', 'tela', 'destaque', 'imagens', 'imagem_ia', 'imagem_mostra', 'imagem_evita'] };
  const schema = { type: 'OBJECT', properties: { noticia: { type: 'INTEGER' }, gancho_fala: { type: 'STRING' }, gancho_tela: { type: 'STRING' },
    capitulos: { type: 'ARRAY', items: capitulo }, titulo: { type: 'STRING' }, descricao: { type: 'STRING' }, pergunta: { type: 'STRING' },
    hashtags: { type: 'ARRAY', items: { type: 'STRING' } } },
    required: ['noticia', 'gancho_fala', 'gancho_tela', 'capitulos', 'titulo', 'descricao', 'pergunta', 'hashtags'] };
  const serie = r.SERIES.viral;
  const edsCartao = Array.isArray(cfg.cartoes) ? cfg.cartoes : Object.keys(cfg.cartoes || {});
  const pedido = 'FECHAMENTO FIXO (já incluído pelo sistema, conte no tempo): "' + serie.fala + '"\n\n' + blocoNoticias(noticias) +
    (edsCartao.length ? '\n\nCARTÃO (tela sem foto, com o destaque grande): editorias ' + edsCartao.join(', ') +
      '. Se escolher uma notícia dessas editorias, destaque e contexto são obrigatórios em TODOS os capítulos.' : '') + require('fabrica/robos/aprender').licoesDoRobo(c, 'abertura', { ativo: cfg.aprender !== false }) + (extra ? '\n\n' + extra : '');
  const sistema = P.ROTEIRO_VIRAL.replace(/\{MIN\}/g, cfg.duracao_min_seg || 70).replace(/\{MAX\}/g, cfg.duracao_max_seg || 110);
  return arrumarRoteiroViral(await s.gemini(cfg, sistema, pedido, schema, 0.6, 'Roteiro do viral'), noticias);
}

// O código confere o roteiro do viral (puro, testável): 1 notícia que existe, 4 capítulos com o nome fixo de cada um
function arrumarRoteiroViral(k, noticias) {
  const tema = noticias.find(n => n.n === Number(k.noticia)) || noticias[0] || {};
  const caps = (k.capitulos || []).slice(0, r.CAPITULOS_VIRAL.length);
  k.cenas = caps.map((x, i) => Object.assign({}, x, { noticia: tema.n, editoria: tema.editoria || '', capitulo: r.CAPITULOS_VIRAL[i] }));
  delete k.capitulos; delete k.noticia;
  k = arrumarRoteiro(k, noticias, r.SERIES.viral, r.CAPITULOS_VIRAL.length);
  k.formato = 'viral';
  return k;
}

// Números das notícias pedidas pelo /pauta que ficaram sem cena no roteiro (puro, testável)
function pedidasFora(roteiro, noticias) {
  return noticias.filter(n => n.pedido && !(roteiro.cenas || []).some(x => x.noticia === n.n)).map(n => n.n);
}

// O código confere o que a IA devolveu (puro, testável): só notícias que existem, sem repetir, na ordem de impacto
// que a IA escolheu; termos de foto em lista (1 a 3); fechamento da série; nome do canal.
// porNoticia: quantas cenas a MESMA notícia pode ter (1 no giro; 4 na checagem do viral, uma por capítulo).
function arrumarRoteiro(k, noticias, serie, porNoticia = 1) {
  const vistas = new Map();
  k.cenas = (k.cenas || []).filter(x => {
    const n = Number(x.noticia);
    if (!noticias.some(y => y.n === n) || (vistas.get(n) || 0) >= porNoticia) return false;
    vistas.set(n, (vistas.get(n) || 0) + 1); x.noticia = n; return true;
  });
  for (const x of k.cenas) {
    x.imagens = (Array.isArray(x.imagens) ? x.imagens : [x.imagem_prompt]).map(s2 => String(s2 || '').trim()).filter(Boolean).slice(0, 3);
    x.imagem_prompt = x.imagens[0] || '';   // compatível com o resto do robô ("cena 2: ..." troca esta)
    x.destaque = String(x.destaque || '').trim().slice(0, 30);
    x.contexto = x.destaque ? String(x.contexto || '').trim().slice(0, 60) : '';   // frase-chave do cartão (07/12/2026)
    x.imagem_ia = String(x.imagem_ia || '').trim().slice(0, 600) || x.imagem_prompt;   // descrição para a imagem gerada por IA
    x.imagem_mostra = String(x.imagem_mostra || '').trim().slice(0, 160);   // o que a cena precisa mostrar e o que não pode (28/12/2026): vão para a conferência
    x.imagem_evita = String(x.imagem_evita || '').trim().slice(0, 200);
  }
  k.fechamento_fala = serie.fala;
  k.fechamento_tela = serie.tela;
  k.serie = serie.nome;
  return r.nomeDoCanal(k);
}

// Notícias que entraram no roteiro (na ordem dele) e as que a IA deixou de fora (ficam guardadas para um ajuste)
function separarNoticias(todas, roteiro) {
  // sem repetir: na checagem do viral a mesma notícia tem 4 capítulos, mas conta uma vez só
  const usadas = [...new Set((roteiro.cenas || []).map(x => todas.find(n => n.n === x.noticia)).filter(Boolean))];
  return { usadas, fora: todas.filter(n => !usadas.includes(n)) };
}

// ------------------------------------------------------------------ 5. revisão do roteiro
async function revisar(cfg, roteiro, noticias) {
  const schema = { type: 'OBJECT', properties: {
    detalhes_sem_fonte: { type: 'ARRAY', items: { type: 'STRING' } }, opiniao: { type: 'ARRAY', items: { type: 'STRING' } },
    troca_de_noticia: { type: 'ARRAY', items: { type: 'STRING' } }, impacto_sem_fonte: { type: 'ARRAY', items: { type: 'STRING' } },
  }, required: ['detalhes_sem_fonte', 'opiniao', 'troca_de_noticia', 'impacto_sem_fonte'] };
  const texto = ['ABERTURA: "' + roteiro.gancho_fala + '" | tela "' + roteiro.gancho_tela + '"']
    .concat((roteiro.cenas || []).map((x, i) => 'CENA ' + (i + 1) + ' (notícia ' + x.noticia + '): "' + x.fala + '" | tela "' + x.tela + '"'))
    .concat(['TÍTULO: ' + roteiro.titulo, 'PERGUNTA: ' + roteiro.pergunta]).join('\n');
  try {
    const v = await s.gemini(cfg, P.REVISAO, 'FATOS CHECADOS:\n' + blocoNoticias(noticias) + '\n\nROTEIRO:\n' + texto, schema, 0, 'Revisão');
    return (v.detalhes_sem_fonte || []).map(d => 'detalhe sem fonte: ' + d)
      .concat((v.opiniao || []).map(d => 'opinião/adjetivo: ' + d))
      .concat((v.troca_de_noticia || []).map(d => 'notícias misturadas: ' + d))
      .concat((v.impacto_sem_fonte || []).map(d => 'impacto sem fonte: ' + d));
  } catch (e) {
    return ['revisão automática não rodou (' + e.message.slice(0, 80) + '): confira o roteiro com atenção'];
  }
}

// Ajuste pedido pelo Telegram (novo gancho, mais curto, instrução livre): reescreve e reconfere.
// Os fatos e as fontes nunca mudam: só o texto.
async function refazerRoteiro(cfg, pauta, instrucao) {
  cfg = r.cfgDoFormato(cfg, pauta.edicao);   // a checagem do viral tem as próprias regras de duração
  const todas = (pauta.noticias || []).concat(pauta.noticias_fora || []);   // pode trazer de volta uma que ficou de fora
  const novo = await escrever(cfg, todas, pauta.edicao,
    'ROTEIRO ATUAL (JSON):\n' + JSON.stringify(pauta.roteiro) + '\n\nPEDIDO DE AJUSTE DO DONO DO CANAL: ' + instrucao +
    '\nMantenha todas as regras (só os fatos checados, números por extenso na fala, sem tomar lado).');
  const sep = separarNoticias(todas, novo);
  pauta.noticias = sep.usadas;
  pauta.noticias_fora = sep.fora;
  pauta.roteiro = novo;
  pauta.versao = (pauta.versao || 1) + 1;
  pauta.duracao_estimada = r.estimarDuracao(novo);
  pauta.alertas = r.travas(novo, pauta.noticias, cfg).concat(await revisar(cfg, novo, pauta.noticias));
  (pauta.historico = pauta.historico || []).push({ ts: new Date().toISOString(), acao: 'ajuste: ' + instrucao.slice(0, 120) });
  return pauta;
}

// ------------------------------------------------------------------ mensagem do Telegram
function formatarPauta(p) {
  const k = p.roteiro;
  const l = [];
  l.push('📰 GIRO 60 — ' + (k.serie || 'edição da ' + p.edicao.nome) + ' (' + (p.edicao.publicar_em ? ag.diaHoraBR(p.edicao.publicar_em) : 'reserva') + ') · ' + p.id);
  l.push('⏳ Vale até ' + ag.diaHoraBR(p.vence_em) + ' (depois disso vira notícia velha e o robô não publica)');
  for (const n of p.noticias) {
    l.push('');
    l.push((NUM[n.n] || n.n + '.') + ' [' + n.editoria + '] ' + n.checagem.fato_central + (n.pedido ? '  📝 você pediu' : ''));
    for (const a of n.checagem.afirmacoes) l.push('   ' + ICONE[a.status] + ' ' + a.texto + (a.veiculos && a.veiculos.length ? ' (' + a.veiculos.join(', ') + ')' : ''));
    if (n.checagem.ressalvas) l.push('   ⚖️ ' + n.checagem.ressalvas);
    if (n.checagem.lados) l.push('   ↔️ ' + n.checagem.lados);
    l.push('   📚 ' + r.fontesUsadas(n.checagem, n.fontes).map(f => r.nomeVeiculo(f.dominio) + ' ' + f.url).join(' · '));
  }
  l.push('');
  l.push('🎬 Roteiro (~' + p.duracao_estimada + ' s):');
  l.push('ABERTURA: ' + k.gancho_fala + '  |  tela: ' + k.gancho_tela);
  for (const x of k.cenas || []) l.push((NUM[x.noticia] || x.noticia) + ' ' + x.fala + '  |  tela: ' + x.tela +
    (x.destaque ? '  |  destaque: ' + x.destaque : '') + '  |  fotos: ' + (x.imagens || [x.imagem_prompt]).join(' / '));
  l.push('FIM: ' + k.fechamento_fala);
  if ((p.noticias_fora || []).length) l.push('🗂️ Checadas, mas fora do roteiro: ' + p.noticias_fora.map(n => n.assunto).join(' · ') +
    ' (para incluir, responda pedindo)');
  // notícia pedida pelo /pauta que não foi ao ar neste giro: o Igor fica sabendo por quê
  for (const n of (p.noticias_fora || []).filter(x => x.pedido)) l.push('📝 A notícia que você pediu ficou fora do roteiro: ' + n.assunto + ' (volta no próximo giro, se ainda valer)');
  for (const n of (p.cortadas || []).filter(x => x.pedido)) l.push('📝 A notícia que você pediu foi cortada pelo editor: ' + n.assunto + ' — ' + (n.motivos || []).join(' · '));
  l.push('');
  l.push('📝 Título: ' + k.titulo);
  if (p.alertas.length) { l.push(''); l.push('⚠️ Alertas:'); for (const a of p.alertas) l.push('• ' + a); }
  return l.join('\n');
}

// ------------------------------------------------------------------ principal
async function principal() {
  let cfg = c.lerConfig();
  const agora = new Date();
  const hoje = agora.toISOString();
  // Rodando pelo botão (Run workflow), FORCAR=true: sempre gera, para a próxima edição.
  // Rodada automática (largada, cron de reserva, novo giro pedido pelo editor): a edição é a da largada (agenda.edicaoDaRodada);
  // chegou tarde para ela, não monta nada (07/12/2026: cron atrasado da manhã montava o giro da noite às 7h37).
  const manual = process.env.FORCAR === 'true';
  // botão com formato "viral": monta a checagem do viral para o próximo dia dela (para testar fora do horário)
  const edicao = manual ? (process.env.FORMATO === 'viral' ? ag.edicaoViral(cfg, agora, true) : ag.proximaEdicao(cfg, agora)) : ag.edicaoDaRodada(cfg, agora);
  if (!edicao) { c.log('nenhuma edição para esta rodada (a largada do viral só trabalha nos dias dele); nada a fazer'); return; }
  // 🔎 checagem do viral (15/12/2026): mesmo caminho do giro, com as regras dela (config.yml → viral)
  const viral = edicao.formato === 'viral';
  const cfgGiro = cfg;
  cfg = r.cfgDoFormato(cfg, edicao);
  if (!manual && edicao.atrasada) {
    c.log('rodada atrasada: a edição da ' + edicao.nome + ' (' + ag.diaHoraBR(edicao.publicar_em) + ') já está em cima da hora; ' +
      'o giro da edição seguinte começa na largada dela'); return;
  }
  // As rodadas de repescagem só trabalham se a principal não entregou o giro desta edição.
  if (!manual && jaTemGiro(lerPautas(), edicao)) { c.log('já tem giro da edição ' + edicao.nome + '; nada a fazer'); return; }
  let passo = 'coleta';
  try {
    // 1 e 2. coleta e triagem
    const usados = assuntosUsados(cfg);
    const { candidatos, falhas, lidas } = await coletar(cfg, usados);
    if (!candidatos.length) throw new Error('nenhuma manchete nova (' + lidas + ' lidas; feeds com falha: ' + (falhas.join(', ') || 'nenhum') + ')');
    passo = 'triagem';
    const escolhidas = await triagem(cfg, candidatos, usados, viral ? P.TRIAGEM_VIRAL : P.TRIAGEM);

    // 3. checagem, uma notícia por vez, até completar o giro
    let falhasIA = 0;   // checagens seguidas que falharam por causa da IA (Google sobrecarregado)
    const meta = cfg.noticias_por_giro || 5;
    let minimo = cfg.noticias_minimo || 3;
    const checadas = new Set();   // manchetes já checadas nesta rodada (as rodadas extras não repetem)
    // Notícias pedidas pelo /pauta (03/12/2026): já passaram na MESMA checagem e ainda não estragaram. Entram primeiro,
    // e escolherNoticias e o roteiro as mantêm (a IA só escolhe a posição). Nunca mais que o máximo do giro.
    passo = 'notícias pedidas';
    // (a checagem do viral não leva notícia pedida: ela é de um assunto só)
    const pedidos = viral ? [] : (await require('./encomenda').pedidosDoGiro(cfgGiro, lerPautas(), agora)).slice(0, meta);
    const aprovadas = pedidos.map(p => Object.assign({}, p.noticia, { pedido: p.id }));
    for (const n of aprovadas) checadas.add(r.norm(n.manchete).slice(0, 70));
    // teste do vídeo curto: checa a mesma quantidade de notícias e conta só a mais forte. Com notícia pedida, sai o giro normal.
    if (!pedidos.length && r.edicaoCurta(cfgGiro, edicao, lerPautas())) { edicao.curto = true; minimo = 1; cfg = r.cfgDoFormato(cfg, edicao); c.log('teste: esta edição sai CURTA (1 notícia)'); }
    if (pedidos.length) c.log(pedidos.length + ' notícia(s) pedida(s) pelo /pauta entram neste giro: ' + pedidos.map(p => p.id).join(', '));
    const checarLista = async lista => { for (const x of lista) {
      if (aprovadas.length >= meta) break;
      const chave = r.norm(x.titulo).slice(0, 70);
      if (checadas.has(chave)) continue;
      checadas.add(chave);
      const registro = { data: hoje, manchete: x.titulo, veiculo: x.veiculo, link: x.link, assunto: x.assunto, editoria: x.editoria, nota: x.nota };
      c.log('→ [' + x.nota + '] ' + x.titulo);
      passo = 'pesquisa';
      const fontes = await pesquisarNoticia(cfg, x);
      if (!fontes.length) { c.acrescentarJsonl(c.ARQ.temas, Object.assign(registro, { status: 'barrada', motivo: 'sem matéria encontrada' })); continue; }
      passo = 'checagem';
      let checagem;
      try { checagem = await checar(cfg, x, fontes); falhasIA = 0; }
      catch (e) {
        // 26/11/2026: um 503 do Google numa única checagem derrubava a rodada inteira (e jogava fora os créditos gastos)
        if (++falhasIA >= 3) throw e;
        c.log('  checagem falhou (' + e.message.slice(0, 100) + '): pulando esta notícia');
        c.acrescentarJsonl(c.ARQ.temas, Object.assign(registro, { status: 'barrada', motivo: 'IA indisponível na checagem' }));
        continue;
      }
      if (checagem.veredito !== 'PASSA') {
        c.log('  barrada: ' + checagem.motivo);
        c.acrescentarJsonl(c.ARQ.temas, Object.assign(registro, { status: 'barrada', motivo: 'checagem: ' + String(checagem.motivo).slice(0, 200) }));
        continue;
      }
      aprovadas.push(noticiaAprovada(x, checagem, fontes));
    } };
    const ordem = ordemDeChecagem(escolhidas, escolhidas.length);
    const limite = cfg.candidatas_checadas || 8, extras = cfg.candidatas_extras || 8;
    await checarLista(ordem.slice(0, limite));
    // O giro tem que sair (decisão do Igor, 01/12/2026): faltando notícia, volta a procurar. A checagem NUNCA afrouxa.
    // Rodada extra 1: mais candidatas da mesma triagem.
    if (aprovadas.length < minimo && ordem.length > limite) {
      passo = 'rodada extra 1';
      c.log('só ' + aprovadas.length + ' aprovada(s): rodada extra 1, checando mais ' + extras + ' candidatas');
      await checarLista(ordem.slice(limite, limite + extras));
    }
    // Rodada extra 2: janela de tempo maior (manchetes mais antigas, ainda do dia) e nova triagem.
    if (aprovadas.length < minimo) {
      passo = 'rodada extra 2';
      const horas = cfg.janela_horas_extra || 24;
      c.log('só ' + aprovadas.length + ' aprovada(s): rodada extra 2, manchetes das últimas ' + horas + ' h');
      const ja = new Set(candidatos.map(x => r.norm(x.titulo).slice(0, 70)));
      const mais = (await coletar(Object.assign({}, cfg, { janela_horas: horas }), usados)).candidatos
        .filter(x => !ja.has(r.norm(x.titulo).slice(0, 70)));
      if (mais.length) await checarLista(ordemDeChecagem(await triagem(cfg, mais, usados, viral ? P.TRIAGEM_VIRAL : P.TRIAGEM), extras));
    }
    if (aprovadas.length < minimo) {
      await c.telegram('📰 Giro 60 — edição da ' + edicao.nome + ' (' + c.dataBR() + ')\nSó ' + aprovadas.length + ' notícia(s) passaram na checagem ' +
        'mesmo com as rodadas extras (o mínimo é ' + minimo + '). 🔁 O robô procura de novo na próxima repescagem. Os motivos ficaram em dados/temas.jsonl.');
      return;
    }

    // 4 e 5. roteiro e revisão
    passo = 'roteiro';
    const candidatas = r.escolherNoticias(aprovadas, meta);
    const roteiro = await escrever(cfg, candidatas, edicao);
    // a IA escolhe de 3 a 5 e a ordem de impacto: o giro guarda as usadas (na ordem dela) e as que ficaram de fora
    const { usadas: noticias, fora: noticiasFora } = separarNoticias(candidatas, roteiro);
    const id = c.novoId(proximoNumero(agora), agora);
    const pauta = {
      id, criada_em: hoje, status: 'aguardando', categoria: viral ? 'viral' : 'giro', edicao,
      // vale X horas depois de criado, e nunca menos que 1 h depois do horário da edição (giro feito à mão de manhã para a noite)
      vence_em: new Date(Math.max(agora.getTime() + (cfg.validade_horas || 9) * 3600000, Date.parse(edicao.publicar_em) + 3600000)).toISOString(),
      tema: noticias.map(n => n.assunto).join(' · '),
      noticias, noticias_fora: noticiasFora, roteiro, duracao_estimada: r.estimarDuracao(roteiro),
      alertas: r.travas(roteiro, noticias, cfg).concat(await revisar(cfg, roteiro, noticias)),
      historico: [{ ts: hoje, acao: 'criada' }],
    };
    c.salvarJson(path.join(c.ARQ.pautas, id + '.json'), pauta);
    for (const n of noticias) c.acrescentarJsonl(c.ARQ.temas, { data: hoje, id, manchete: n.manchete, veiculo: n.veiculo, link: n.link,
      assunto: n.assunto, editoria: n.editoria, nota: n.nota, status: 'no_giro' });

    // 6. agente revisor (config.yml → revisor): revisa, corrige e decide no lugar do Igor
    const rv = require('./revisor');
    const modoRev = rv.modo(cfg);
    let decisao = null;
    if (modoRev !== 'desligado') {
      passo = 'revisor';
      // quantos giros desta edição o editor já descartou (no 3º, o giro sai com o que tem)
      pauta.descartes_edicao = lerPautas().filter(p => p.edicao && p.edicao.publicar_em === edicao.publicar_em && p.status === 'descartada').length;
      // se o revisor quebrar (IA fora do ar), decide pelas travas do código: o giro não fica esperando ninguém
      try { decisao = await rv.revisarPauta(cfg, pauta); }
      catch (e) { c.log('revisor quebrou: ' + e.message); decisao = rv.decidirSemRevisor(pauta, cfg); }
      for (const n of pauta.cortadas || []) c.acrescentarJsonl(c.ARQ.temas, { data: new Date().toISOString(), id, manchete: n.manchete, veiculo: n.veiculo,
        link: n.link, assunto: n.assunto, editoria: n.editoria, status: 'barrada', motivo: 'cortada pelo editor: ' + (n.motivos || []).join(' · ').slice(0, 200) });
      c.salvarJson(path.join(c.ARQ.pautas, id + '.json'), pauta);
    }
    const aprovaSozinho = modoRev === 'sozinho' && decisao && decisao.acao === 'aprovar';

    // 6b. descartado pelo editor (na dúvida, fica de fora): o giro não sai assim, e o robô já busca outro
    if (modoRev === 'sozinho' && decisao && decisao.acao === 'descartar') {
      passo = 'descarte pelo editor';
      pauta.status = 'descartada';
      pauta.historico.push({ ts: new Date().toISOString(), acao: 'descartada pelo editor' });
      c.salvarJson(path.join(c.ARQ.pautas, id + '.json'), pauta);
      // origem "editor": a nova rodada é da MESMA edição (pela largada), nunca pula para a seguinte
      const buscou = await c.dispararWorkflow('pautas.yml', { origem: 'editor' });
      // 08/12/2026: sem mensagem (o dono não quer aviso de cada giro); fica no log
      c.log('🗑 ' + id + ' — ' + rv.textoDecisao(decisao, modoRev) + ' · ' +
        (buscou ? 'buscando outro giro para a edição da ' + edicao.nome + ' agora' : 'outro giro na próxima repescagem'));
      return;
    }

    // 7. Telegram
    passo = 'Telegram';
    const k = require('./cliques');
    // aprovada pelo revisor (08/12/2026): o giro não vai ao Telegram — o dono não quer aviso de post novo.
    // Nos modos sombra/desligado o giro vai com os botões, como antes.
    if (!aprovaSozinho) {
      const ids = await c.telegram(formatarPauta(pauta) + (decisao ? '\n\n' + rv.textoDecisao(decisao, modoRev) : ''), k.BOTOES(id));
      pauta.telegram_msg = ids[ids.length - 1];
      pauta.mensagens = ids;
      c.salvarJson(path.join(c.ARQ.pautas, id + '.json'), pauta);
    } else c.log('giro ' + id + ' aprovado pelo editor (sem mensagem no Telegram)');

    // 8. aprovada pelo revisor: o mesmo caminho do ✅ Aprovar, e já chama a produção do vídeo
    if (aprovaSozinho) {
      passo = 'aprovação pelo revisor';
      const res = k.aplicarAcao(pauta, 'ap', c.horaBR(), new Date().toISOString());
      if (!res.salvar) throw new Error('o revisor aprovou, mas a pauta não aceitou: ' + res.aviso);
      pauta.historico.push({ ts: new Date().toISOString(), acao: 'aprovada pelo agente revisor' });
      c.salvarJson(path.join(c.ARQ.pautas, id + '.json'), pauta);
      for (const reg of res.registros || []) c.acrescentarJsonl(c.ARQ[reg.arquivo], reg.dados);
      // a produção espera esta rodada salvar no repositório (mesmo grupo "giro-dados") e então começa
      if (!(await c.dispararWorkflow('producao.yml', {})))
        await c.avisarErro('revisor — chamar a produção', 'a pauta ' + id + ' foi aprovada, mas não consegui começar a produção. ' +
          'Abra a aba Actions, escolha "Produzir vídeo" e clique em "Run workflow".');
      else c.log('🎬 ' + id + ': produção do vídeo pedida pelo revisor; agenda para ' + ag.diaHoraBR(edicao.publicar_em));
    }
    // o uso da rodada fica só no log (07/12/2026: a mensagem "📊 Uso desta rodada" saiu do Telegram); feed com falha ainda avisa
    c.log('uso desta rodada: ' + s.USO.gemini + ' chamadas à IA' + (s.USO.reserva ? ' (' + s.USO.reserva + ' no modelo reserva)' : '') +
      ' · ' + s.USO.tavily + ' créditos da Tavily');
    if (falhas.length) await c.telegram('⚠️ Giro ' + id + ': feeds que falharam nesta rodada: ' + falhas.join(', '));
    c.log('fim: giro ' + id + ' com ' + noticias.length + ' notícias');
  } catch (e) {
    await c.avisarErro('pautas — ' + passo, new Error(e.message + '\n🔁 Repescagem automática daqui a 40 minutos (se ainda não tiver giro desta edição).'));
    process.exitCode = 1;
  }
}

if (require.main === module) principal();
module.exports = { arrumarRoteiro, arrumarRoteiroViral, escreverViral, separarNoticias, principal, coletar, formatarPauta, escrever, revisar, refazerRoteiro, assuntosUsados, proximoNumero, ordemDeChecagem, jaTemGiro, blocoNoticias,
  lerPautas, pesquisarNoticia, checar, noticiaAprovada, pedidasFora };
