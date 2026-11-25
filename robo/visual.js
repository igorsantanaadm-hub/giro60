// 🎨 Visual do Giro 60: telas 1080×1920 em HTML, fotografadas com o Chrome (Playwright).
// Estilo de telejornal: fundo azul-noite, marca vermelha, etiqueta colorida da editoria, manchete grande,
// foto ilustrativa com crédito e legenda da narração embaixo (acima da área que os botões do Reels/TikTok cobrem).
// Fonte: Archivo (Google Fonts, licença OFL), carregada na hora; sem internet, cai para Arial.
const fs = require('fs');
const os = require('os');
const path = require('path');

const LARGURA = 1080, ALTURA = 1920;
const COR = { noite: '#0B1F3A', noite2: '#13315C', vermelho: '#E63946', amarelo: '#FFD166', branco: '#FFFFFF', cinza: '#AFC3DA' };
// cor da etiqueta de cada editoria (a que não estiver aqui usa o vermelho da marca)
const COR_EDITORIA = { 'brasil': '#2A9D8F', 'politica': '#7B61FF', 'economia': '#1F9D55', 'mundo': '#3A86FF',
  'saude e ciencia': '#00A6C8', 'tecnologia': '#8338EC', 'esportes': '#F77F00', 'cultura': '#D6336C' };
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const corEditoria = ed => COR_EDITORIA[norm(ed)] || COR.vermelho;
const arq = p => 'file://' + path.resolve(p);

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
.etiqueta{position:absolute;left:60px;top:240px;font-size:38px;font-weight:800;text-transform:uppercase;letter-spacing:2px;
  padding:10px 26px;border-radius:10px}
.manchete{position:absolute;left:60px;right:60px;top:320px;height:300px;display:flex;align-items:center}
.manchete div{font-size:92px;font-weight:900;line-height:1.04;letter-spacing:-1px}
.foto{position:absolute;left:60px;right:60px;top:650px;height:700px;border-radius:28px;overflow:hidden;background:${COR.noite2};
  box-shadow:0 24px 60px rgba(0,0,0,.45)}
.foto img{width:100%;height:100%;object-fit:cover;display:block}
.foto .credito{position:absolute;left:0;right:0;bottom:0;padding:14px 22px;font-size:26px;font-weight:500;color:#fff;
  background:linear-gradient(transparent, rgba(0,0,0,.7))}
.foto .credito{display:flex;justify-content:space-between;gap:20px}
.foto .credito b{font-weight:800;white-space:nowrap}
.destaque{position:absolute;left:34px;top:34px;max-width:880px;background:${COR.amarelo};color:${COR.noite};font-size:92px;font-weight:900;
  line-height:1;padding:16px 30px;border-radius:18px;box-shadow:0 14px 40px rgba(0,0,0,.45);letter-spacing:-1px}
.semfoto{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:230px;font-weight:900;opacity:.25}
.legenda{position:absolute;left:60px;right:60px;top:1385px;height:220px;display:flex;align-items:center;justify-content:center}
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
    h += logo(190, 560, 150);
    h += `<div class="manchete" data-caber style="top:860px;height:260px;justify-content:center;text-align:center"><div style="font-size:96px">${destacar(dados.tela || 'Siga o *Giro 60*')}</div></div>`;
    h += `<div style="position:absolute;left:80px;right:80px;top:1170px;text-align:center;font-size:44px;font-weight:600;color:${COR.cinza};line-height:1.3">` +
      `As notícias que importam, rápido.<br>Checadas em 2 veículos, ${esc(dados.rotulo || 'duas vezes por dia')}.</div>`;
    if (dados.legenda) h += `<div class="legenda" data-caber style="top:1420px"><div>${destacar(dados.legenda)}</div></div>`;
    return h + AJUSTE;
  }
  h += logo(60, 60, 64);
  h += `<div class="data">${esc(dados.rotulo || '')}</div>`;
  if (tipo === 'cena' && dados.total) {
    h += '<div class="pontos">' + Array.from({ length: dados.total }, (_, i) =>
      `<i class="${i + 1 < dados.indice ? 'feito' : i + 1 === dados.indice ? 'agora' : ''}"></i>`).join('') + '</div>';
  }
  const etiqueta = tipo === 'gancho' ? (dados.serie || 'Giro de notícias') : dados.editoria;
  if (etiqueta) h += `<div class="etiqueta" style="background:${tipo === 'gancho' ? COR.vermelho : corEditoria(dados.editoria)}">${esc(etiqueta)}</div>`;
  h += `<div class="manchete" data-caber><div>${destacar(dados.tela)}</div></div>`;
  // destaque: o dado mais forte da notícia (número ou até 3 palavras), grande, em amarelo, sobre a foto
  // fonte: os veículos que confirmaram a notícia (o diferencial do canal aparecendo na tela)
  // texto longo diminui (até 12 letras: 92 px; até 20: 70 px; mais que isso: 54 px) para nunca estourar a foto
  const tamDestaque = String(dados.destaque || '').length <= 12 ? '' : String(dados.destaque).length <= 20 ? ' style="font-size:70px"' : ' style="font-size:54px"';
  const destaque = dados.destaque ? `<div class="destaque"${tamDestaque}>${esc(dados.destaque)}</div>` : '';
  const fonte = dados.fonte ? `<b>Fonte: ${esc(dados.fonte)}</b>` : '';
  h += '<div class="foto">' + (dados.imagem
    ? `<img src="${arq(dados.imagem)}"><div class="credito"><span>Imagem ilustrativa${dados.credito ? ' · ' + esc(dados.credito) : ''}</span>${fonte}</div>`
    : `<div class="semfoto" style="color:${corEditoria(dados.editoria)}">${tipo === 'cena' ? dados.indice : '60'}</div>${fonte ? '<div class="credito"><span></span>' + fonte + '</div>' : ''}`) + destaque + '</div>';
  if (dados.legenda) h += `<div class="legenda" data-caber><div>${destacar(dados.legenda)}</div></div>`;
  return h + AJUSTE;
}

// ------------------------------------------------------------------ renderização
// O servidor do GitHub (ubuntu-latest) já vem com o Google Chrome; aqui só apontamos para ele.
const CHROME = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
async function abrirNavegador() {
  const { chromium } = require('playwright-core');
  if (!CHROME) throw new Error('Chrome não encontrado no servidor (defina CHROME_PATH)');
  return chromium.launch({ executablePath: CHROME, args: ['--allow-file-access-from-files', '--disable-web-security'] });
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

module.exports = { LARGURA, ALTURA, COR, htmlTela, renderizar, destacar, corEditoria };
