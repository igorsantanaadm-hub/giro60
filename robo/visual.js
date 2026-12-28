// 🎨 Visual do Giro 60: telas 1080×1920 em HTML, fotografadas com o Chrome (Playwright).
// Estilo de telejornal: fundo azul-noite, marca vermelha, etiqueta colorida da editoria, manchete grande,
// foto ilustrativa com crédito e legenda da narração, todo texto importante dentro da AREA_SEGURA (fora da interface das redes).
// Fonte: Archivo (Google Fonts, licença OFL), carregada na hora; sem internet, cai para Arial.
const fs = require('fs');
const os = require('os');
const path = require('path');

const LARGURA = 1080, ALTURA = 1920;
// ÁREA SEGURA (12/12/2026, [motor]): o pedaço da tela que NENHUMA rede cobre com a interface (nome do perfil,
// descrição, botões de curtir/comentar/compartilhar). Todo texto importante (editoria, número, título, fonte,
// legenda falada) fica aqui dentro; o teste "área segura" confere no Chrome. Medidas em 1080×1920, pela rede mais rígida:
//  - topo 288 px: YouTube Shorts (Reels ~270 = 14%; TikTok ~240)
//  - base 672 px livres (até 1248): Reels 35% e Shorts 672 (TikTok ~660)
//  - esquerda 72 px: TikTok ~120 nos anúncios, Reels 6% (~65), Shorts 48 — 72 é o mais apertado que não esmaga o texto
//  - direita 200 px livres (até 880): coluna de botões do Shorts (192) e do TikTok (~180)
// Referências: guia de anúncios da Meta (Reels 14/35/6%), modelos de "safe zone" do TikTok e do Google Ads (vertical).
// Medidas não oficiais em texto; se uma rede mudar, troque só aqui e rode npm test.
const AREA_SEGURA = { topo: 288, base: 1248, esquerda: 72, direita: 880 };
const SEG = AREA_SEGURA, MARGEM_DIR = LARGURA - SEG.direita;   // 200 px livres à direita
const COR = { noite: '#0B1F3A', noite2: '#13315C', vermelho: '#E63946', amarelo: '#FFD166', branco: '#FFFFFF', cinza: '#AFC3DA' };
// cor da etiqueta de cada editoria (a que não estiver aqui usa o vermelho da marca)
const COR_EDITORIA = { 'brasil': '#2A9D8F', 'politica': '#7B61FF', 'economia': '#1F9D55', 'mundo': '#3A86FF',
  'saude e ciencia': '#00A6C8', 'tecnologia': '#8338EC', 'esportes': '#F77F00', 'cultura': '#D6336C' };
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const corEditoria = ed => COR_EDITORIA[norm(ed)] || COR.vermelho;
const arq = p => 'file://' + path.resolve(p);

// ------------------------------------------------------------------ CARTÕES de texto e números (07/12/2026)
// Política e economia (config.yml → cartoes; no Varzeiro, arbitragem) não usam foto: foto de prédio, de político ou
// de dinheiro quase nunca diz a notícia e era o que mais voltava do revisor. A tela vira um CARTÃO tipográfico:
// o número/dado principal (destaque) bem grande, a frase-chave (contexto), a manchete e um ícone simples. Sem foto,
// sem gastar cota de imagem. Ícones desenhados aqui mesmo (SVG), sem biblioteca nem arquivo.
const ICONES = {
  noticia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12.500h7M7 16h4"/></svg>',
  colunas: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"><path d="M10 34 L50 12 L90 34 Z"/><path d="M18 40v38M34 40v38M50 40v38M66 40v38M82 40v38"/><path d="M8 86h84"/></svg>',
  grafico: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 88h78"/><path d="M22 88V62M42 88V48M62 88V56M82 88V30"/><path d="M18 46 L40 30 L58 38 L84 14"/><path d="M70 14h14v14"/></svg>',
  moeda: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5"><circle cx="50" cy="50" r="38"/><text x="50" y="62" text-anchor="middle" font-size="32" font-weight="900" fill="currentColor" stroke="none" font-family="Archivo,Arial">R$</text></svg>',
  balanca: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M50 12v74M30 86h40M16 26h68"/><path d="M24 26 L12 54 h24 Z"/><path d="M76 26 L64 54 h24 Z"/></svg>',
  apito: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"><circle cx="38" cy="58" r="24"/><path d="M50 36 h38 v16 h-24"/><circle cx="38" cy="58" r="6" fill="currentColor"/></svg>',
  cartoes: '<svg viewBox="0 0 100 100"><rect x="18" y="20" width="36" height="54" rx="5" fill="#FFD166" transform="rotate(-12 36 47)"/><rect x="46" y="26" width="36" height="54" rx="5" fill="#E63946" transform="rotate(10 64 53)"/></svg>',
};
// O ícone do cartão: pelo assunto, ou o padrão da editoria no config (puro, testável)
function iconeDoCartao(padrao, texto) {
  const t = norm(texto);
  if (/cartao (amarelo|vermelho)|cartoes|expuls/.test(t)) return 'cartoes';
  // ("juiz" fica de fora: no Varzeiro, juiz é o árbitro)
  if (/\b(stf|stj|tse|justica|julga\w*|tribunal|condena\w*)\b/.test(t)) return 'balanca';
  if (/r\$|\breais\b|salario|preco|imposto|tarifa|conta de luz/.test(t)) return 'moeda';
  if (/%|juros|inflacao|\bpib\b|selic|dolar|bolsa|\balta\b|queda|cresc/.test(t)) return 'grafico';
  return ICONES[padrao] ? padrao : 'grafico';
}
// Cartão de reserva (28/12/2026): nenhuma imagem conferida serviu para a cena. Sem número forte, mostra só ícone e manchete.
function cartaoReserva(cena) {
  return { icone: iconeDoCartao('noticia', [cena && cena.destaque, cena && cena.contexto, cena && cena.tela].join(' ')), reserva: true };
}
// Fundo do cartão (28/12/2026, [motor]): foto do acervo aprovado por tema, escurecida, atrás do número. Sem foto, o fundo de cor.
const fundoDoCartao = d => d.cartao && d.cartao.fundo
  ? `<div class="fundo-cartao"><img id="fcart" src="${arq(d.cartao.fundo)}"></div><div class="credito-ia" id="cred">Imagem ilustrativa</div>` : '';
// A cena vira cartão? config.yml → cartoes: { editoria: ícone padrão } (ou lista de editorias). Devolve { icone } ou null.
function cartaoDaCena(cfg, cena) {
  if (!cena) return null;
  const mapa = Array.isArray((cfg || {}).cartoes) ? Object.fromEntries(cfg.cartoes.map(e => [e, 'grafico'])) : ((cfg || {}).cartoes || {});
  const ed = Object.keys(mapa).find(k => norm(k) === norm(cena.editoria));
  if (!ed) return null;
  return { icone: iconeDoCartao(mapa[ed], [cena.destaque, cena.contexto, cena.tela].join(' ')) };
}
// MENOS TEXTO NA TELA (12/12/2026, [motor], item 4 da auditoria; decisão do Igor):
// - na tela vai só o AVISO CURTO da imagem; autor, banco e licença vão na legenda das redes (regras.js → legendaRede,
//   linha "Imagens: ..."). "Imagem gerada por IA" continua SEMPRE na tela (as redes exigem).
// - o selo amarelo do número some quando o título já mostra o mesmo número (o número aparecia duas vezes).
function rotuloDaImagem(f) {
  if (!f) return '';
  return f.ia ? 'Imagem gerada por IA' : f.video ? 'Vídeo ilustrativo' : 'Imagem ilustrativa';
}
function repeteNoTitulo(tela, destaque) {
  const n = x => String(x || '').replace(/\*/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  return !!n(destaque) && n(tela).includes(n(destaque));
}
// Chamada da tela final por cima da última notícia (18/12/2026, item 5): o texto da tela do fechamento
// (regras.js → SERIES, ex.: "Amanhã cedo tem *mais*") e o botão (config.yml → fechamento.botao).
const htmlChamada = (tela, botao, estilo = '') => `<div class="chamada" id="chamada"${estilo}><div class="ch-t">${destacar(tela)}</div>` +
  `<div class="ch-b" id="chb">${esc(botao || 'SEGUE O CANAL')}</div></div>`;
// tamanho do número grande do cartão: quanto mais longo o texto, menor (nunca estoura a largura)
const tamCartao = d => { const n = String(d || '').length; return n <= 8 ? 150 : n <= 12 ? 120 : n <= 18 ? 90 : 72; };
const CSS_CARTAO = `
.fundo-cartao{position:absolute;inset:0;overflow:hidden;z-index:-1}
.fundo-cartao img{width:100%;height:100%;object-fit:cover;filter:brightness(.8) saturate(.85)}
.fundo-cartao::after{content:'';position:absolute;inset:0;background:radial-gradient(circle at 50% 28%, var(--cor) -40%, rgba(7,20,40,.45) 60%),linear-gradient(rgba(7,20,40,.35),rgba(7,20,40,.8))}
body.cartao{background:radial-gradient(circle at 50% 28%, var(--cor) 0%, rgba(0,0,0,0) 62%), linear-gradient(160deg, ${COR.noite2} 0%, ${COR.noite} 55%, #071428 100%)}
.icone{position:absolute;left:${(SEG.esquerda + SEG.direita) / 2 - 65}px;top:300px;width:130px;height:130px;color:#fff;z-index:1}
.icone svg{width:100%;height:100%;display:block}
body.cartao .destaque{left:${SEG.esquerda}px;right:${MARGEM_DIR}px;top:445px;max-width:none;text-align:center;background:none;color:${COR.amarelo};box-shadow:none;
  padding:0;line-height:1;transform-origin:center center;text-shadow:0 10px 40px rgba(0,0,0,.45)}
.contexto{position:absolute;left:${SEG.esquerda + 20}px;right:${MARGEM_DIR + 20}px;top:615px;height:100px;display:flex;align-items:flex-start;justify-content:center;
  text-align:center;font-size:48px;font-weight:700;line-height:1.15;color:${COR.cinza};z-index:2}
body.cartao .manchete{top:715px;height:185px}
`;

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
// Números e a palavra entre *asteriscos* ficam em amarelo (o "60" do nome do canal não é dado: fica como está)
const destacar = s => esc(s).replace(/\*([^*]+)\*/g, '<b class="am">$1</b>').replace(/(?<!Giro )\b(\d+(?:[.,]\d+)*(?:\s?%)?)/gi, '<b class="am">$1</b>');

// ------------------------------------------------------------------ peças comuns
function cabeca() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800;900&display=block');
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${LARGURA}px;height:${ALTURA}px;overflow:hidden}
body{font-family:Archivo,'Liberation Sans',Arial,sans-serif;color:${COR.branco};position:relative;
  background:linear-gradient(160deg, ${COR.noite2} 0%, ${COR.noite} 55%, #071428 100%)}
.am{color:${COR.amarelo}}
.faixa{position:absolute;left:0;right:0;top:0;height:8px;background:${COR.vermelho}}
.logo{position:absolute;display:flex;align-items:center;gap:0;font-weight:900;letter-spacing:1px}
.logo .g{background:${COR.vermelho};color:#fff;border-radius:14px 0 0 14px;padding:6px 18px 6px 22px}
.logo .n{background:#fff;color:${COR.vermelho};border-radius:0 14px 14px 0;padding:6px 18px}
.data{position:absolute;right:60px;top:78px;font-size:34px;font-weight:600;color:${COR.cinza};text-align:right}
.pontos{position:absolute;left:60px;top:190px;display:flex;gap:14px}
.pontos i{display:block;width:70px;height:10px;border-radius:5px;background:rgba(255,255,255,.18)}
.pontos i.feito{background:rgba(255,255,255,.55)}
.pontos i.agora{background:${COR.vermelho}}
.etiqueta{position:absolute;left:${SEG.esquerda}px;top:${SEG.topo + 12}px;font-size:38px;font-weight:800;text-transform:uppercase;letter-spacing:2px;
  padding:10px 26px;border-radius:10px}
.manchete{position:absolute;left:${SEG.esquerda}px;right:${MARGEM_DIR}px;top:380px;height:260px;display:flex;align-items:center}
.manchete div{font-size:92px;font-weight:900;line-height:1.04;letter-spacing:-1px}
.foto{position:absolute;left:${SEG.esquerda}px;right:${MARGEM_DIR}px;top:656px;height:340px;border-radius:28px;overflow:hidden;background:${COR.noite2};
  box-shadow:0 24px 60px rgba(0,0,0,.45)}
.foto img{width:100%;height:100%;object-fit:cover;display:block}
.foto .credito{position:absolute;left:0;right:0;bottom:0;padding:14px 22px;font-size:26px;font-weight:500;color:#fff;
  background:linear-gradient(transparent, rgba(0,0,0,.7))}
.foto .credito{display:flex;justify-content:space-between;gap:20px}
.foto .credito b{font-weight:800;white-space:nowrap}
.destaque{position:absolute;left:34px;top:34px;max-width:880px;background:${COR.amarelo};color:${COR.noite};font-size:92px;font-weight:900;
  line-height:1;padding:16px 30px;border-radius:18px;box-shadow:0 14px 40px rgba(0,0,0,.45);letter-spacing:-1px}
.semfoto{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:230px;font-weight:900;opacity:.25}
.legenda{position:absolute;left:${SEG.esquerda}px;right:${MARGEM_DIR}px;top:1010px;height:230px;display:flex;align-items:center;justify-content:center}
.chamada{position:absolute;left:${SEG.esquerda}px;right:${MARGEM_DIR}px;top:${SEG.topo + 72}px;min-height:200px;z-index:6;
  background:#071426;border-left:10px solid ${COR.vermelho};border-radius:14px;padding:24px 28px;
  display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:18px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.chamada .ch-t{font-size:58px;font-weight:900;line-height:1.05;letter-spacing:-.5px}
.chamada .ch-b{font-size:40px;font-weight:900;letter-spacing:2px;color:#fff;background:${COR.vermelho};padding:10px 30px;border-radius:60px}
.legenda div{font-size:64px;font-weight:800;line-height:1.12;text-align:center;background:rgba(7,20,40,.82);
  border-left:10px solid ${COR.vermelho};padding:18px 30px;border-radius:12px}
</style></head><body><div class="faixa"></div>`;
}
const logo = (x, y, tamanho) => `<div class="logo" style="left:${x}px;top:${y}px;font-size:${tamanho}px"><span class="g">GIRO</span><span class="n">60</span></div>`;
// Diminui a fonte até o texto caber na caixa, DEPOIS de as fontes carregarem (senão mede com a fonte errada)
const AJUSTE = `<script>
const caber = () => document.querySelectorAll('[data-caber]').forEach(caixa => {
  const t = caixa.firstElementChild; let tam = parseFloat(getComputedStyle(t).fontSize);
  while ((t.scrollWidth > caixa.clientWidth || t.scrollHeight > caixa.clientHeight) && tam > 28) { tam -= 3; t.style.fontSize = tam + 'px'; }
});
const pronto = () => { caber(); document.body.dataset.pronto = '1'; };
window.addEventListener('load', () => {
  const espera = Promise.all(['900 80px Archivo', '800 60px Archivo', '600 30px Archivo'].map(f => document.fonts.load(f).catch(() => null)));
  Promise.race([espera.then(() => document.fonts.ready), new Promise(r => setTimeout(r, 8000))]).then(pronto, pronto);
});
</script></body></html>`;

// ------------------------------------------------------------------ telas
// tipo: 'gancho' | 'cena' | 'fechamento'
// dados: { tela, legenda, imagem (jpg), credito, editoria, indice (1, 2…), total, rotulo (ex.: "ter., 24/11 · manhã") }
function htmlTela(tipo, dados) {
  let h = cabeca();
  if (tipo === 'fechamento') {
    h += logo(200, 310, 110);
    h += `<div class="manchete" data-caber style="top:480px;height:220px;justify-content:center;text-align:center"><div style="font-size:96px">${destacar(dados.tela || 'Siga o *Giro 60*')}</div></div>`;
    h += `<div style="position:absolute;left:${SEG.esquerda}px;right:${MARGEM_DIR}px;top:715px;text-align:center;font-size:44px;font-weight:600;color:${COR.cinza};line-height:1.3">` +
      `${esc(dados.frase != null ? dados.frase : 'As notícias que importam, rápido.')}<br>Todo dia ${esc(dados.rotulo || 'duas vezes por dia')}.</div>`;
    if (dados.legenda) h += `<div class="legenda" data-caber><div>${destacar(dados.legenda)}</div></div>`;
    return h + AJUSTE;
  }
  h += logo(60, 60, 64);
  if (dados.rotulo) h += `<div class="data">${esc(dados.rotulo)}</div>`;   // sem data na tela (item 6): nem a caixa
  if (tipo === 'cena' && dados.total) {
    h += '<div class="pontos">' + Array.from({ length: dados.total }, (_, i) =>
      `<i class="${i + 1 < dados.indice ? 'feito' : i + 1 === dados.indice ? 'agora' : ''}"></i>`).join('') + '</div>';
  }
  // checagem do viral: a etiqueta é o capítulo ("• O SUSTO"), não a editoria
  // abertura: o selo da série (se ligado) ou, sem ele, a editoria da 1ª notícia (item 6, 18/12/2026)
  const selo = tipo === 'gancho' && !!dados.serie;
  const etiqueta = selo ? dados.serie : tipo === 'gancho' ? dados.editoria : dados.capitulo ? '• ' + dados.capitulo.toUpperCase() : dados.editoria;
  if (etiqueta) h += `<div class="etiqueta" style="background:${selo ? COR.vermelho : corEditoria(dados.editoria)}">${esc(etiqueta)}</div>`;
  h += `<div class="manchete" data-caber><div>${destacar(dados.tela)}</div></div>`;
  // destaque: o dado mais forte da notícia (número ou até 3 palavras), grande, em amarelo, sobre a foto
  // fonte: os veículos que confirmaram a notícia (o diferencial do canal aparecendo na tela)
  // texto longo diminui (até 12 letras: 92 px; até 20: 70 px; mais que isso: 54 px) para nunca estourar a foto
  const tamDestaque = String(dados.destaque || '').length <= 12 ? '' : String(dados.destaque).length <= 20 ? ' style="font-size:70px"' : ' style="font-size:54px"';
  const destaque = dados.destaque && !repeteNoTitulo(dados.tela, dados.destaque) ? `<div class="destaque"${tamDestaque}>${esc(dados.destaque)}</div>` : '';
  const fonte = dados.fonte ? `<b>Fonte: ${esc(dados.fonte)}</b>` : '';
  // tela final junto da última notícia (18/12/2026): a chamada vai por cima, igual ao vídeo animado
  const chamada = dados.chamada ? htmlChamada(dados.chamada, dados.botao) : '';
  // cartão de texto e números (07/12/2026): no lugar da foto, ícone + número grande + frase-chave, na cor da editoria
  if (dados.cartao) {
    h += `<div class="foto" style="background:${corEditoria(dados.editoria)};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;text-align:center;padding:40px">` +
      `<div style="color:#fff">${(ICONES[dados.cartao.icone] || ICONES.grafico).replace('<svg ', '<svg width="200" height="200" ')}</div>` +
      (dados.destaque ? `<div style="font-size:${Math.min(150, tamCartao(dados.destaque))}px;font-weight:900;line-height:1;color:${COR.amarelo}">${esc(dados.destaque)}</div>` : '') +
      (dados.contexto ? `<div style="font-size:44px;font-weight:700;line-height:1.15">${esc(dados.contexto)}</div>` : '') +
      (fonte ? '<div class="credito"><span></span>' + fonte + '</div>' : '') + '</div>';
    if (dados.legenda) h += `<div class="legenda" data-caber><div>${destacar(dados.legenda)}</div></div>`;
    return h + chamada + AJUSTE;
  }
  h += '<div class="foto">' + (dados.imagem
    ? `<img src="${arq(dados.imagem)}"><div class="credito"><span>${rotuloDaImagem({ ia: dados.ia })}</span>${fonte}</div>`
    : `<div class="semfoto" style="color:${corEditoria(dados.editoria)}">${tipo === 'cena' ? dados.indice : '60'}</div>${fonte ? '<div class="credito"><span></span>' + fonte + '</div>' : ''}`) + destaque + '</div>';
  if (dados.legenda) h += `<div class="legenda" data-caber><div>${destacar(dados.legenda)}</div></div>`;
  return h + chamada + AJUSTE;
}

// ------------------------------------------------------------------ telas ANIMADAS (28/11/2026)
// Mesma cara das telas paradas, mas cada cena é uma página com setT(t) (t em segundos desde o começo da cena):
// manchete entra palavra por palavra, foto entra e troca com transição e zoom lento, destaque "estoura" e o número conta,
// barra de progresso anda e a LEGENDA acende a palavra que está sendo falada. robo/animacao.js filma quadro a quadro.

// Palavras da manchete, com o destaque amarelo dos números e do *trecho entre asteriscos* (puro, testável)
function palavrasDaManchete(tela) {
  const saida = [];
  let dentro = false;
  for (const bruto of String(tela || '').split(/\s+/).filter(Boolean)) {
    let p = bruto;
    // o asterisco de fechar pode vir antes da pontuação ("*taxado*?"): sai do mesmo jeito (15/12/2026)
    const abre = p.startsWith('*'), fecha = /\*[?!.,:;…]*$/.test(p);
    p = p.replace(/^\*/, '').replace(/\*([?!.,:;…]*)$/, '$1');
    if (abre) dentro = true;
    const am = dentro || (/\d/.test(p) && !/^60\b/.test(p));
    saida.push({ p, am });
    if (fecha) dentro = false;
  }
  return saida;
}

// Tela cheia (28/11/2026, pedido do Igor: "a foto no meio parece fraco"): imagem ocupando a tela toda com zoom lento,
// escurecida em cima (marca e editoria) e embaixo (manchete e legenda), que ficam por cima dela.
const CSS_CHEIA = `
.foto{left:0;right:0;top:0;height:${ALTURA}px;border-radius:0;box-shadow:none;z-index:0}
.sombra{position:absolute;left:0;right:0;z-index:1;pointer-events:none}
.sombra.cima{top:0;height:560px;background:linear-gradient(rgba(7,20,40,.88),rgba(7,20,40,0))}
.sombra.baixo{top:420px;bottom:0;background:linear-gradient(rgba(7,20,40,0),rgba(7,20,40,.72) 25%,rgba(7,20,40,.9))}
.logo,.data,.pontos,.etiqueta,.manchete,.legenda,.destaque,.fonte,.credito-ia{z-index:2}
.manchete{top:520px;height:380px;align-items:flex-end}
.manchete div{text-shadow:0 6px 30px rgba(0,0,0,.55)}
.destaque{position:absolute;left:${SEG.esquerda}px;top:384px;max-width:${SEG.direita - SEG.esquerda}px}
.fonte{position:absolute;left:${SEG.esquerda}px;right:${MARGEM_DIR}px;top:912px;font-size:30px;font-weight:800;color:${COR.amarelo};opacity:0;letter-spacing:.5px}
.credito-ia{position:absolute;right:${MARGEM_DIR}px;top:${SEG.topo + 22}px;font-size:28px;font-weight:700;color:#fff;text-align:right;
  background:rgba(7,20,40,.6);padding:4px 14px;border-radius:8px;white-space:nowrap}
.credito-ia:empty{display:none}
.data{z-index:2}
`;

const CSS_ANIM = `
.w{display:inline-block;will-change:transform,opacity;opacity:0}
.foto .fx{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;will-change:transform,opacity}
.foto .credito{z-index:2}
.destaque{z-index:3;transform-origin:left top;opacity:0}
.pontos i{position:relative;overflow:hidden}
.pontos i.agora{background:rgba(255,255,255,.18)}
.pontos i b{position:absolute;left:0;top:0;bottom:0;width:0;background:${COR.vermelho}}
#legt{font-size:64px;font-weight:800;line-height:1.14;text-align:center;background:rgba(7,20,40,.86);
  border-left:10px solid ${COR.vermelho};padding:18px 30px;border-radius:12px}
#legt .lw{display:inline-block}
#legt .lw.f{opacity:.5}
#legt .lw.a{color:${COR.noite};background:${COR.amarelo};border-radius:10px;padding:0 .1em;margin:0 -.04em}
`;

// ------------------------------------------------------------------ GRÁFICO e MAPA com dado oficial (08/12/2026)
// Vindos do teste da "fábrica": a série do Banco Central se desenha enquanto a voz fala; o mapa do IBGE começa no
// Brasil inteiro e dá zoom no estado e na cidade NA HORA em que a voz diz o nome. Dados: robo/dados_oficiais.js.
const CSS_EXTRAS = `
#wipe{position:absolute;top:-10%;left:0;width:1300px;height:120%;z-index:9;pointer-events:none;
  background:linear-gradient(90deg,transparent,${COR.vermelho} 18%,${COR.vermelho} 82%,transparent);transform:skewX(-14deg) translateX(-1700px)}
.gf-rot{position:absolute;left:${SEG.esquerda}px;top:376px;font-size:30px;font-weight:800;color:${COR.cinza};letter-spacing:2px;text-transform:uppercase;z-index:2}
.gf{position:absolute;left:0;top:0;z-index:1}
.gf .gr{stroke:rgba(255,255,255,.12);stroke-width:2}.gf .gr.v{stroke-dasharray:6 8}
.gf .grt{fill:${COR.cinza};font-size:26px;font-weight:700;text-anchor:end;font-family:Archivo,Arial}
.gf .grm{fill:${COR.cinza};font-size:26px;font-weight:800;font-family:Archivo,Arial;letter-spacing:2px}
.gf .linha{fill:none;stroke:${COR.amarelo};stroke-width:8;stroke-linejoin:round;stroke-linecap:round}
.gf .ref{stroke:${COR.vermelho};stroke-width:4;stroke-dasharray:14 10}
.gf .reft{fill:${COR.vermelho};font-size:32px;font-weight:900;font-family:Archivo,Arial}
.gf-bolha{position:absolute;z-index:3;transform:translate(-100%,-130%);background:${COR.amarelo};color:${COR.noite};font-size:46px;font-weight:900;
  padding:8px 18px;border-radius:12px;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.4)}
.gf-bolha small{display:block;font-size:22px;font-weight:800;opacity:.75}
.mp{position:absolute;left:0;top:0}
.mp .uf{fill:rgba(255,255,255,.06);stroke:rgba(255,255,255,.55);stroke-width:2;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.mp .uf.alvo{stroke:${COR.amarelo};stroke-width:4}
.mp .mun path{fill:none;stroke:rgba(255,255,255,.5);stroke-width:1;vector-effect:non-scaling-stroke}
.mp .cid{fill:rgba(230,57,70,.15);stroke:${COR.vermelho};stroke-width:5;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.mp-uf{position:absolute;transform:translate(-50%,-50%);font-size:60px;font-weight:900;letter-spacing:4px;color:${COR.amarelo};
  text-shadow:0 4px 20px rgba(0,0,0,.8);opacity:0;white-space:nowrap;text-transform:uppercase}
.mp-cid{position:absolute;font-size:52px;font-weight:900;color:#fff;background:${COR.vermelho};padding:6px 20px;border-radius:8px;white-space:nowrap;
  transform-origin:50% 0;box-shadow:0 14px 40px rgba(0,0,0,.5);opacity:0}
body.grafico .manchete,body.mapa .manchete{top:760px;height:140px}
#segue{position:absolute;left:${(SEG.esquerda + SEG.direita) / 2 - 300}px;top:912px;width:600px;text-align:center;font-size:52px;font-weight:900;letter-spacing:2px;
  color:#fff;background:${COR.vermelho};padding:14px 0;border-radius:80px;box-shadow:0 20px 60px rgba(230,57,70,.45);opacity:0}
`;

// Instante (na cena) em que a voz diz um nome, pelas palavras da legenda; senão, o padrão (puro, testável)
function momentoDoNome(cena, nome, padrao) {
  const n = s => norm(s).replace(/[^a-z0-9]/g, '');
  const alvo = String(nome || '').split(/\s+/).map(n).filter(Boolean);
  const ws = [].concat(...(cena.legendas || []).map(l => l.palavras || []));
  if (alvo.length) for (let i = 0; i + alvo.length <= ws.length; i++) {
    if (alvo.every((a, j) => n(ws[i + j].p) === a)) return ws[i].inicio;
  }
  return padrao;
}
// Número de um destaque ("R$ 5,60" → 5.6; "13,75%" → 13.75); sem número, null (puro)
function numeroDoDestaque(d) {
  const m = String(d || '').match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?/);
  return m ? Number(m[1].replace(/\./g, '') + (m[2] ? '.' + m[2] : '')) : null;
}
// Desenho do gráfico (puro): pontos na tela, grade, meses, linha de referência no número da fala
function desenhoDoGrafico(g, destaque) {
  const vs = g.pontos.map(p => p.v);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  const passo = [0.05, 0.1, 0.25, 0.5, 1, 2, 2.5, 5, 10, 25, 50, 100].find(x => (hi - lo) / x <= 6) || 100;
  lo = Math.floor(lo / passo) * passo; hi = Math.ceil(hi / passo) * passo; if (hi === lo) hi = lo + passo;
  const X0 = 150, X1 = SEG.direita - 72, Y0 = 440, Y1 = 690;   // 12/12: dentro da área segura (rótulo do último mês até 880)
  const px = i => X0 + (X1 - X0) * i / Math.max(1, g.pontos.length - 1), py = v => Y1 - (Y1 - Y0) * (v - lo) / (hi - lo);
  const casasGrade = passo === 0.05 || passo === 0.25 ? 2 : passo < 1 || passo === 2.5 ? 1 : 0;
  let grade = '';
  for (let v = lo; v <= hi + 1e-9; v += passo) grade += `<line x1="${X0}" x2="${X1}" y1="${py(v).toFixed(1)}" y2="${py(v).toFixed(1)}" class="gr"/>` +
    `<text x="${X0 - 14}" y="${(py(v) + 9).toFixed(1)}" class="grt">${v.toFixed(casasGrade).replace('.', ',')}</text>`;
  const MES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const longa = new Set(g.pontos.map(p => p.data.slice(6))).size > 1 && g.pontos.length > 120;
  let ant = '';
  g.pontos.forEach((p, i) => {
    const m = p.data.slice(3, 5);
    if (m === ant) return; ant = m;
    if (longa && !['01', '07'].includes(m)) return;        // série longa: só janeiro e julho
    grade += `<line x1="${px(i).toFixed(1)}" x2="${px(i).toFixed(1)}" y1="${Y0}" y2="${Y1}" class="gr v"/>` +
      `<text x="${px(i).toFixed(1)}" y="${Y1 + 44}" class="grm">${MES[+m - 1]}${longa ? '/' + p.data.slice(8) : ''}</text>`;
  });
  const ref = numeroDoDestaque(destaque);
  const temRef = ref != null && ref > lo && ref < hi;
  return { X0, Y1, grade, pts: g.pontos.map((p, i) => [+px(i).toFixed(1), +py(p.v).toFixed(1)]),
    ref: temRef ? { y: +py(ref).toFixed(1), texto: String(destaque) } : null };
}

// O roteiro da animação que roda dentro da página
const SCRIPT_ANIM = () => `
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const easeOut=x=>1-Math.pow(1-clamp(x),3);
const easeBack=x=>{x=clamp(x);const c1=1.7,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2);};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const escH=s=>String(s).replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));
const ABERTURA_ADIANTA=5;   // segundos: na abertura, todas as entradas já terminaram no quadro 0
function entra(el,t0,t,dy=40,dur=.35,dx=0){ if(!el)return; const p=easeOut((t-t0)/dur); el.style.opacity=p;
  el.style.transform='translate('+((1-p)*dx)+'px,'+((1-p)*dy)+'px)'; }
let legAtual=-1;
function legenda(t){
  const ls=C.legendas, box=$('#legt'); if(!box||!ls.length) return;
  let i=ls.findIndex(l=>t>=l.inicio&&t<l.fim); if(i<0) i=t<ls[0].inicio?0:ls.length-1;
  if(i!==legAtual){ legAtual=i;
    box.innerHTML=ls[i].palavras.map(w=>'<span class="lw">'+escH(w[0])+'</span>').join(' ');
    box.style.fontSize=''; let tam=parseFloat(getComputedStyle(box).fontSize); const cx=$('#leg');
    while((box.scrollWidth>cx.clientWidth||box.offsetHeight>cx.clientHeight)&&tam>30){tam-=3;box.style.fontSize=tam+'px';} }
  const ws=ls[i].palavras; $$('#legt .lw').forEach((el,k)=>{const w=ws[k]; el.className='lw'+(t>=w[1]&&t<w[2]?' a':(t<w[1]?' f':''));});
}
function fotos(t){
  const imgs=$$('.fx'); let atual=0;
  imgs.forEach((im,k)=>{ const f=C.fotos[k]; if(!f) return;
    const op=k===0?easeOut((t+.35)/.35):(t<f.inicio?0:easeOut((t-f.inicio)/.3)); im.style.opacity=op;
    const p=clamp((t-f.inicio)/Math.max(.5,f.fim-f.inicio+.3)); const s=C.tipo==='gancho'&&k===0?1.16-.12*easeOut(t/.8)+.06*p:k%2?1.13-.1*p:1.03+.1*p;   // abertura: a imagem chega com impulso
    im.style.transform='scale('+s.toFixed(4)+')'; if(t>=f.inicio) atual=k; });
  const cr=$('#cred'); if(cr&&C.fotos[atual]) cr.textContent=C.fotos[atual].rotulo;   // só o aviso curto (o crédito vai na legenda da rede)
}
// vídeo de fundo: a cada quadro vai para o instante certo (em loop) e espera a imagem chegar
function videos(t){
  return Promise.all($$('video.fx').map(vd=>{ const k=$$('.fx').indexOf(vd), f=C.fotos[k]; if(!f||!vd.duration) return null;
    const alvo=Math.max(0,t-f.inicio)%Math.max(.5,vd.duration-.1); if(Math.abs(vd.currentTime-alvo)<.001) return null;
    return new Promise(ok=>{ const fim=()=>{vd.removeEventListener('seeked',fim);ok();}; vd.addEventListener('seeked',fim); setTimeout(fim,1500); vd.currentTime=alvo; }); }));
}
function faixa(t){ const w=$('#wipe'); if(w) w.style.transform='skewX(-14deg) translateX('+(-1700+3200*easeOut(t/.55))+'px)'; }
const suave=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;};
const easeOut2=x=>{x=clamp(x);return 1-Math.pow(1-x,2);};
function grafico(t){
  const g=C.grafico; if(!g) return;
  const p=easeOut2((t-g.t0)/(g.t1-g.t0)), P=g.pts, f=p*(P.length-1), i=Math.min(P.length-2,Math.floor(f)), r=f-i;
  const x=P[i][0]+(P[i+1][0]-P[i][0])*r, y=P[i][1]+(P[i+1][1]-P[i][1])*r, k=Math.round(f);
  $('#gfclip').setAttribute('width',(x-g.X0+12).toFixed(1));
  const pt=$('#gfpt'); pt.setAttribute('cx',x.toFixed(1)); pt.setAttribute('cy',y.toFixed(1));
  // 12/12/2026 [motor]: a bolha mostra só DADO REAL: o ponto da série mais perto da ponta da linha, com a data dele.
  // Antes ela mostrava a conta intermediária entre dois meses ("R$ 5,17 em 01/10" quando o dado era 5,12).
  const j=k;
  const b=$('#gfb'); b.style.left=Math.max(330,P[j][0])+'px'; b.style.top=P[j][1]+'px'; b.style.opacity=clamp((t-g.t0)/.3);
  $('#gfv').textContent=g.fmt[0]+g.vs[j].toFixed(g.casas).replace('.',',')+g.fmt[1]; $('#gfd').textContent='em '+g.datas[j];
  const q=(Math.max(0,t-g.t1)%1.2)/1.2, pu=$('#gfpu'); pu.setAttribute('cx',x.toFixed(1)); pu.setAttribute('cy',y.toFixed(1));
  pu.setAttribute('r',(16+40*q).toFixed(1)); pu.setAttribute('opacity',t<g.t1?0:(1-q).toFixed(2));
  const rf=$('#gfref'); if(rf) rf.setAttribute('opacity',clamp((t-g.tref)/.4));
}
// rótulo centrado (estado, cidade) não sai da área segura pelos lados (12/12/2026)
function dentro(el){ if(!el||el.dataset.x) return; const larg=C.seg.direita-C.seg.esquerda-8;
  let tam=parseFloat(getComputedStyle(el).fontSize); while(el.offsetWidth>larg&&tam>28){tam-=2;el.style.fontSize=tam+'px';}
  const w=el.offsetWidth, x=parseFloat(el.style.left);
  el.dataset.x=1; el.style.left=Math.min(C.seg.direita-w/2,Math.max(C.seg.esquerda+w/2,x))+'px'; }
function mapa(t){
  const m=C.mapa; if(!m) return; dentro($('#mplu'));
  const z1=suave((t-m.tUF)/1.3), z2=m.cam2?suave((t-m.tZ)/1.4):0;
  const A=z2>0?m.cam1:m.cam0, B=z2>0?m.cam2:m.cam1, p=z2>0?z2:z1;
  const k=Math.exp(Math.log(A.k)+(Math.log(B.k)-Math.log(A.k))*p), fa=B.k===A.k?p:(k-A.k)/(B.k-A.k);
  $('#mpcam').setAttribute('transform','translate('+(A.x+(B.x-A.x)*fa).toFixed(2)+','+(A.y+(B.y-A.y)*fa).toFixed(2)+') scale('+k.toFixed(4)+')');
  const uf=$('#mpuf'); if(uf) uf.style.fill='rgba(255,209,102,'+(0.08+0.32*z1-0.25*z2).toFixed(3)+')';
  $('#mpmun').setAttribute('opacity',(0.55*z1).toFixed(2));
  $('#mplu').style.opacity=(clamp((t-m.tUF-1.1)/.4)*(m.cam2?1-clamp((t-m.tZ)/.3):1)).toFixed(2);
  if(!m.cam2) return;
  $('#mpcid').style.fill='rgba(230,57,70,'+(0.15+0.75*clamp((t-m.tZ-.6)/.8)).toFixed(3)+')';
  const a=clamp((t-m.tCid)/.4); $('#mpalvo').setAttribute('opacity',a.toFixed(2));
  dentro($('#mplc'));
  const lc=$('#mplc'); lc.style.opacity=a.toFixed(2); lc.style.transform='translate(-50%,0) scale('+(.6+.4*easeBack(a)).toFixed(3)+')';
  const dq=Math.max(0,t-m.tCid), q1=(dq/1.1)%1, q2=((dq+.55)/1.1)%1;
  $('#mpp1').setAttribute('r',(26+80*q1).toFixed(1)); $('#mpp1').setAttribute('opacity',(1-q1).toFixed(2));
  $('#mpp2').setAttribute('r',(26+80*q2).toFixed(1)); $('#mpp2').setAttribute('opacity',(1-q2).toFixed(2));
}
window.setT=function(t){
  faixa(t);
  if(C.tipo==='fechamento'){
    const sg=$('#segue'); if(sg){ const t0=Math.max(.8,C.duracao-2.6), a=clamp((t-t0)/.3), bate=t>t0+.4?1+.05*Math.abs(Math.sin((t-t0-.4)*Math.PI*1.4)):1;
      sg.style.opacity=a; sg.style.transform='scale('+((.5+.5*easeBack((t-t0)/.35))*bate).toFixed(3)+')'; }
    const lg=$('.logo'); if(lg){const p=easeBack(t/.5); lg.style.transform='scale('+(.7+.3*p)+')'; lg.style.opacity=clamp(t/.25);}
    $$('.w').forEach((w,i)=>entra(w,.25+i*.06,t,36)); entra($('#sub'),.6,t,30); legenda(t); return;
  }
  // ABERTURA PRONTA NO QUADRO 0 (12/12/2026, [motor]): o 1º quadro vira a capa e a 1ª imagem no feed, então a abertura
  // já nasce com selo, título e número (valor real, sem contagem). As entradas usam o relógio adiantado (te);
  // o movimento da abertura é a faixa vermelha passando e o número dando uma batida. As outras cenas não mudam.
  const pronta=C.tipo==='gancho', te=pronta?t+ABERTURA_ADIANTA:t;
  entra($('.etiqueta'),0,te,0,.3,-60);
  $$('.w').forEach((w,i)=>entra(w,.08+i*.045,te,36,.32));
  const ft=$('.foto'); if(ft){ft.style.opacity=easeOut((te+.15)/.3);}
  fotos(t);
  const dt=$('.destaque'); if(dt&&C.destaque&&!C.grafico){
    if(pronta){ const bate=Math.sin(Math.PI*clamp(t/.45)); dt.style.opacity=1; dt.style.transform='scale('+(1+.1*bate).toFixed(3)+')'; dt.textContent=C.destaque; }
    // 12/12/2026 [motor]: sem contagem. O número já entra com o valor real (só o "pulo" anima); a contagem mostrava
    // valores falsos ("R$ 1 bi" para R$ 7 bi) em quem pausava, tirava print ou recebia o quadro como capa.
    else { const t0=.45; const p=easeBack((t-t0)/.35);
    dt.style.opacity=clamp((t-t0)/.12); dt.style.transform='scale('+(.6+.4*p)+') rotate('+((1-clamp((t-t0)/.35))*-4)+'deg)';
    dt.textContent=C.destaque; } }
  const fo=$('#fonte'); if(fo) fo.style.opacity=clamp((te-.6)/.3);
  grafico(t); mapa(t);
  if(pronta){ const lg=$('.logo'); if(lg){ const p=easeBack(t/.45); lg.style.transformOrigin='0 0'; lg.style.transform='scale('+(1.7-.7*p).toFixed(3)+')'; } }
  const fc=$('#fcart'); if(fc) fc.style.transform='scale('+(1.04+.1*clamp(t/C.duracao)).toFixed(4)+')';
  const ic=$('.icone'); if(ic){ const p=easeBack((te-.1)/.4); ic.style.opacity=clamp((te-.1)/.2)*.92; ic.style.transform='scale('+(.5+.5*p)+')'; }
  entra($('#ctx'),.9,te,30);
  // tela final junto da última notícia: a chamada entra quando a despedida começa e o botão pulsa (como o "SEGUE O CANAL")
  const ch=$('#chamada'); if(ch&&C.chamada!=null){ const t0=C.chamada; entra(ch,t0,t,0,.35,-80);
    const bt=$('#chb'), bate=t>t0+.5?1+.06*Math.abs(Math.sin((t-t0-.5)*Math.PI*1.4)):1; bt.style.transform='scale('+bate.toFixed(3)+')'; }
  const bar=$('.pontos i.agora b'); if(bar) bar.style.width=(clamp(t/C.duracao)*100)+'%';
  legenda(t);
  return Promise.all([videos(t), aplicarSequencias(C.fotos.map(f=>f.seq), t)]);   // foto num estilo: põe o quadro certo (robo/estilos.js)
};
window.addEventListener('load',()=>{
  const pronto=()=>{ document.querySelectorAll('[data-caber]').forEach(caixa=>{ const t=caixa.firstElementChild;
      let tam=parseFloat(getComputedStyle(t).fontSize);
      while((t.scrollWidth>caixa.clientWidth||t.scrollHeight>caixa.clientHeight)&&tam>28){tam-=3;t.style.fontSize=tam+'px';} });
    const vids=$$('video.fx').map(vd=>vd.readyState>=2?null:new Promise(ok=>{vd.addEventListener('loadeddata',ok,{once:true});vd.addEventListener('error',ok,{once:true});setTimeout(ok,10000);}));
    Promise.all(vids).then(()=>window.setT(0)).then(()=>{ document.body.dataset.pronto='1'; }); };
  const espera=Promise.all(['900 80px Archivo','800 60px Archivo','600 30px Archivo'].map(f=>document.fonts.load(f).catch(()=>null)));
  Promise.race([espera.then(()=>document.fonts.ready),new Promise(r=>setTimeout(r,8000))]).then(pronto,pronto);
});`;

// cena: { tipo, duracao, legendas: [{ inicio, fim, palavras: [{ p, inicio, fim }] }], fotos: [{ arquivo, credito, inicio, fim }],
//         dados: { tela, editoria, destaque, fonte, indice, total, rotulo, serie } }
function htmlAnimado(cena) {
  const d = cena.dados || {}, tipo = cena.tipo;
  let h = cabeca().replace('</style>', CSS_ANIM + (cena.tipo === 'fechamento' ? '' : CSS_CHEIA) + CSS_EXTRAS + '</style>');
  if ((cena.fotos || []).some(f => f.quadros)) h = h.replace('</style>', require('./estilos').CSS_ESTILO + '</style>');
  const extras = {};   // tempos do gráfico e do mapa, que vão para dentro da página
  const manchete = palavrasDaManchete(d.tela || (tipo === 'fechamento' ? 'Siga o *Giro 60*' : ''))
    .map(w => `<span class="w${w.am ? ' am' : ''}">${esc(w.p)}</span>`).join(' ');
  if (tipo === 'fechamento') {
    h += logo(200, 310, 110);
    h += `<div class="manchete" data-caber style="top:480px;height:220px;justify-content:center;text-align:center"><div style="font-size:96px">${manchete}</div></div>`;
    h += `<div id="sub" style="position:absolute;left:${SEG.esquerda}px;right:${MARGEM_DIR}px;top:715px;text-align:center;font-size:44px;font-weight:600;color:${COR.cinza};line-height:1.3;opacity:0">` +
      `${esc(d.frase != null ? d.frase : 'As notícias que importam, rápido.')}<br>Todo dia ${esc(d.rotulo || 'duas vezes por dia')}.</div>`;
  } else {
    h += logo(60, 60, 64);
    if (d.rotulo) h += `<div class="data">${esc(d.rotulo)}</div>`;   // sem data na tela (item 6): nem a caixa
    if (tipo === 'cena' && d.total) h += '<div class="pontos">' + Array.from({ length: d.total }, (_, i) =>
      i + 1 < d.indice ? '<i class="feito"></i>' : i + 1 === d.indice ? '<i class="agora"><b></b></i>' : '<i></i>').join('') + '</div>';
    // abertura: o selo da série (se ligado) ou, sem ele, a editoria da 1ª notícia (item 6, 18/12/2026)
    const selo = tipo === 'gancho' && !!d.serie;
    const etiqueta = selo ? d.serie : tipo === 'gancho' ? d.editoria : d.capitulo ? '• ' + d.capitulo.toUpperCase() : d.editoria;
    if (etiqueta) h += `<div class="etiqueta" style="opacity:0;background:${selo ? COR.vermelho : corEditoria(d.editoria)}">${esc(etiqueta)}</div>`;
    h += `<div class="manchete" data-caber><div>${manchete}</div></div>`;
    if (d.grafico) {
      // GRÁFICO (08/12/2026): a série oficial se desenha; bolha amarela com o valor e a data seguindo a ponta da linha
      const g = desenhoDoGrafico(d.grafico, d.destaque), linha = 'M' + g.pts.map(p => p.join(',')).join('L');
      h = h.replace('<body>', '<body class="grafico">');
      h += `<div class="gf-rot">${esc(d.grafico.rotulo)} · Banco Central</div>
        <svg class="gf" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}">
        <defs><linearGradient id="gfa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${corEditoria(d.editoria)}" stop-opacity=".6"/><stop offset="1" stop-color="${corEditoria(d.editoria)}" stop-opacity="0"/></linearGradient>
        <clipPath id="gfc"><rect id="gfclip" x="${g.X0 - 12}" y="0" width="0" height="${ALTURA}"/></clipPath></defs>
        ${g.grade}
        <g clip-path="url(#gfc)"><path d="${linha}L${g.pts[g.pts.length - 1][0]},${g.Y1}L${g.X0},${g.Y1}Z" fill="url(#gfa)"/><path class="linha" d="${linha}"/></g>
        ${g.ref ? `<g id="gfref" opacity="0"><line x1="${g.X0}" x2="${SEG.direita - 72}" y1="${g.ref.y}" y2="${g.ref.y}" class="ref"/><text x="${g.X0 + 10}" y="${g.ref.y + 40}" class="reft">${esc(g.ref.texto)}</text></g>` : ''}
        <circle id="gfpu" r="16" fill="none" stroke="${COR.amarelo}" stroke-width="4" opacity="0"/>
        <circle id="gfpt" r="13" fill="${COR.amarelo}" stroke="${COR.noite}" stroke-width="5" cx="${g.pts[0][0]}" cy="${g.pts[0][1]}"/></svg>
        <div class="gf-bolha" id="gfb" style="opacity:0"><span id="gfv"></span><small id="gfd"></small></div>` +
        (d.fonte ? `<div class="fonte" id="fonte">Fonte: ${esc(d.fonte)}</div>` : '');
      const t1 = Math.max(2.5, Math.min(cena.duracao * 0.6, momentoDoNome(cena, String(d.destaque || '').split(/\s+/).pop(), cena.duracao * 0.45) + 0.4));
      // na abertura o gráfico já nasce desenhado (quadro 0 = capa), com a bolha no último valor
      const pronto = tipo === 'gancho';
      extras.grafico = { pts: g.pts, X0: g.X0, t0: pronto ? -1 : 0.5, t1: pronto ? 0 : t1,
        tref: pronto ? -1 : g.ref ? Math.min(t1 - 0.6, momentoDoNome(cena, String(d.destaque).split(/\s+/).slice(-1)[0], t1 - 1)) : 0,
        vs: d.grafico.pontos.map(p => p.v), datas: d.grafico.pontos.map(p => p.data.slice(0, 5)), casas: d.grafico.casas,
        fmt: [d.grafico.prefixo || '', d.grafico.sufixo || ''] };
    } else if (d.mapa && d.mapa.geo) {
      // MAPA (08/12/2026): Brasil → estado (quando a voz diz o nome) → cidade, com o contorno do município em vermelho
      const m = d.mapa, G = m.geo;
      h = h.replace('<body>', '<body class="mapa">');
      h += `<div class="foto" style="opacity:0"><svg class="mp" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}">
        <g id="mpcam">${G.estados.map(e => `<path class="uf${e.alvo ? ' alvo' : ''}"${e.alvo ? ' id="mpuf"' : ''} d="${e.d}"/>`).join('')}
        <g id="mpmun" class="mun" opacity="0"><path d="${G.municipios}"/></g>${G.cidade ? `<path id="mpcid" class="cid" d="${G.cidade}"/>` : ''}</g></svg>
        <div class="mp-uf" id="mplu" style="left:${G.pUF[0]}px;top:${G.pUF[1]}px">${esc(m.nome_uf)}</div>` +
        (G.pCid ? `<svg class="mp" id="mpalvo" opacity="0" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}">
          <circle id="mpp1" cx="${G.pCid[0]}" cy="${G.pCid[1]}" r="26" fill="none" stroke="${COR.vermelho}" stroke-width="6"/>
          <circle id="mpp2" cx="${G.pCid[0]}" cy="${G.pCid[1]}" r="26" fill="none" stroke="${COR.vermelho}" stroke-width="4"/></svg>
          <div class="mp-cid" id="mplc" style="left:${G.pCid[0]}px;top:${G.pCid[1] + 50}px">${esc(m.nome_cidade)} (${esc(m.sigla)})</div>` : '') +
        `</div><div class="sombra cima"></div><div class="sombra baixo"></div><div class="credito-ia" id="cred">Mapa: IBGE</div>` +
        (d.fonte ? `<div class="fonte" id="fonte">Fonte: ${esc(d.fonte)}</div>` : '') +
        (d.destaque && !repeteNoTitulo(d.tela, d.destaque) ? `<div class="destaque">${esc(d.destaque)}</div>` : '');
      const tUF = momentoDoNome(cena, m.nome_uf, 0.6);
      const tCid = G.pCid ? momentoDoNome(cena, m.nome_cidade, Math.max(tUF + 3, cena.duracao * 0.6)) : null;
      extras.mapa = { cam0: G.cam0, cam1: G.cam1, cam2: G.pCid ? G.cam2 : null, tUF: Math.max(0.3, tUF - 0.2),
        tZ: tCid == null ? 0 : Math.max(tUF + 1.6, tCid - 1.7), tCid: tCid == null ? 0 : Math.max(tUF + 2, tCid) };
    } else if (d.cartao) {
      // CARTÃO (07/12/2026): ícone, número grande, frase-chave e manchete, sem foto
      h = h.replace('</style>', CSS_CARTAO + '</style>').replace('<body>', `<body class="cartao" style="--cor:${corEditoria(d.editoria)}aa">`);
      h += fundoDoCartao(d) + `<div class="icone" style="opacity:0">${ICONES[d.cartao.icone] || ICONES.grafico}</div>` +
        (d.contexto ? `<div class="contexto" id="ctx" style="opacity:0">${esc(d.contexto)}</div>` : '') +
        (d.fonte ? `<div class="fonte" id="fonte">Fonte: ${esc(d.fonte)}</div>` : '') +
        (d.destaque ? `<div class="destaque" style="font-size:${tamCartao(d.destaque)}px">${esc(d.destaque)}</div>` : '');
    } else {
    const tamDestaque = String(d.destaque || '').length <= 12 ? '' : String(d.destaque).length <= 20 ? ' style="font-size:70px"' : ' style="font-size:54px"';
    const fotos = (cena.fotos || []).map((f, i) => f.quadros ? `<img class="fx" data-seq="${i}" src="${arq(f.quadros[0])}">` : f.video
      ? `<video class="fx" src="${arq(f.arquivo)}" muted playsinline preload="auto"></video>`
      : `<img class="fx" src="${arq(f.arquivo)}">`).join('');
    h += `<div class="foto" style="opacity:0">` + (fotos ||
      `<div class="semfoto" style="color:${corEditoria(d.editoria)}">${tipo === 'cena' ? d.indice : '60'}</div>`) + '</div>' +
      '<div class="sombra cima"></div><div class="sombra baixo"></div>' +
      `<div class="credito-ia" id="cred">${esc(rotuloDaImagem((cena.fotos || [])[0]))}</div>` +
      (d.fonte ? `<div class="fonte" id="fonte">Fonte: ${esc(d.fonte)}</div>` : '') +
      (d.destaque && !repeteNoTitulo(d.tela, d.destaque) ? `<div class="destaque"${tamDestaque}>${esc(d.destaque)}</div>` : '');
    }
  }
  if (tipo === 'fechamento') h += `<div id="segue">${esc(d.botao || 'SEGUE O CANAL')}</div>`;
  if (cena.chamada) h += htmlChamada(cena.chamada.tela, d.botao, ' style="opacity:0"');
  h += `<div class="legenda" id="leg"><div id="legt"></div></div><div id="wipe"></div>`;
  const dados = { tipo, duracao: cena.duracao, destaque: d.destaque || '', seg: AREA_SEGURA, chamada: cena.chamada ? cena.chamada.inicio : null,
    legendas: (cena.legendas || []).map(l => ({ inicio: l.inicio, fim: l.fim, palavras: l.palavras.map(w => [w.p, w.inicio, w.fim]) })),
    fotos: (cena.fotos || []).map(f => ({ seq: f.quadros ? { quadros: f.quadros.map(arq), laco: f.laco, fps: f.quadros_fps, inicio: require('./estilos').inicioDaSequencia(tipo, f, f.inicio) } : null, inicio: f.inicio, fim: f.fim, rotulo: rotuloDaImagem(f) })) };
  Object.assign(dados, extras);
  return h + '<script>window.C=' + JSON.stringify(dados).replace(/</g, '\\u003c') + ';' + require('./estilos').SCRIPT_SEQUENCIA + SCRIPT_ANIM() + '</script></body></html>';
}

// ------------------------------------------------------------------ renderização
// O servidor do GitHub (ubuntu-latest) já vem com o Google Chrome; aqui só apontamos para ele.
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
async function abrirNavegador(extras = []) {   // extras: opções a mais do Chrome (o papel 3D pede o desenho 3D por processador)
  const { chromium } = require('playwright-core');
  if (!CHROME) throw new Error('Chrome não encontrado no servidor (defina CHROME_PATH)');
  return chromium.launch({ executablePath: CHROME, args: ['--allow-file-access-from-files', '--disable-web-security', ...extras] });
}
// Gera um PNG de cada tela. telas = [{ html, destino }]
async function renderizar(telas) {
  const nav = await abrirNavegador();
  try {
    const pag = await nav.newPage({ viewport: { width: LARGURA, height: ALTURA } });
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-html-'));
    for (const [i, t] of telas.entries()) {
      const html = path.join(pasta, 'tela' + i + '.html');
      fs.writeFileSync(html, t.html);
      await pag.goto('file://' + html);
      await pag.waitForFunction(() => document.body.dataset.pronto === '1', null, { timeout: 20000 });
      fs.mkdirSync(path.dirname(t.destino), { recursive: true });
      await pag.screenshot({ path: t.destino, type: 'png' });
    }
  } finally { await nav.close(); }
  return telas.map(t => t.destino);
}

module.exports = { LARGURA, ALTURA, AREA_SEGURA, COR, rotuloDaImagem, repeteNoTitulo, htmlTela, htmlAnimado, palavrasDaManchete, renderizar, abrirNavegador, destacar, corEditoria,
  cartaoDaCena, cartaoReserva, iconeDoCartao, ICONES, momentoDoNome, numeroDoDestaque, desenhoDoGrafico };
