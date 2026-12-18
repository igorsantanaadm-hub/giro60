// 📊🗺️ Dados oficiais na tela (08/12/2026, vindo do teste da "fábrica"): a notícia ganha um GRÁFICO com a série do
// Banco Central (dólar, Selic, IPCA) ou um MAPA do IBGE que dá zoom no estado e na cidade citados na fala.
// Tudo de API pública e grátis, sem chave (Banco Central: api.bcb.gov.br; IBGE: servicodados.ibge.gov.br).
// Na dúvida, fica de fora: se o assunto não bater certinho ou a API falhar, a cena segue como antes (cartão ou foto).
const c = require('./comum');

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
// tira só o acento (mantém maiúsculas: "Paraná" é estado, "paraná" no meio da frase não conta)
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');

// ================================================================== GRÁFICO (Banco Central, séries SGS)
// teste: procurado na MANCHETE, no destaque e no contexto (não na fala inteira: "milhões de dólares" numa notícia de
// polícia não vira gráfico de câmbio). "dolar" no singular: "dólares" (valor de algo) não conta.
const SERIES = [
  { chave: 'dolar', teste: /\bdolar\b/, codigo: 1, rotulo: 'Dólar · PTAX de venda', prefixo: 'R$ ', casas: 4, dias: 95 },
  { chave: 'selic', teste: /\bselic\b/, codigo: 432, rotulo: 'Selic · meta (% ao ano)', sufixo: '%', casas: 2, dias: 730 },
  { chave: 'ipca12', teste: /\b(ipca|inflacao)\b.*\b(12 meses|doze meses|acumulad)|\b(12 meses|doze meses|acumulad)\w*\b.*\b(ipca|inflacao)\b/, codigo: 13522,
    rotulo: 'IPCA · inflação em 12 meses (%)', sufixo: '%', casas: 2, dias: 760 },
  { chave: 'ipca', teste: /\b(ipca|inflacao)\b/, codigo: 433, rotulo: 'IPCA · inflação do mês (%)', sufixo: '%', casas: 2, dias: 760 },
];
// Qual série combina com a cena (puro, testável). Só em editorias de config.yml → graficos (padrão: economia).
function serieDaCena(cena, cfg = {}) {
  if (!cena || cfg.graficos === false) return null;
  const eds = (Array.isArray(cfg.graficos) ? cfg.graficos : ['economia']).map(norm);
  if (!eds.includes(norm(cena.editoria))) return null;
  const texto = norm([cena.tela, cena.destaque, cena.contexto].join(' ')).replace(/\*/g, '');
  const falaN = norm(cena.fala);
  // IPCA "em 12 meses" pode estar só na fala: olha a fala para escolher ENTRE as duas do IPCA
  for (const s of SERIES) {
    if (s.chave === 'ipca12') { if (/\b(ipca|inflacao)\b/.test(texto) && s.teste.test(texto + ' ' + falaN)) return s; continue; }
    if (s.teste.test(texto)) return s;
  }
  return null;
}

const dataBCB = d => { const p = c.partesBR(d); return String(p.dia).padStart(2, '0') + '/' + String(p.mes).padStart(2, '0') + '/' + p.ano; };
// Busca a série no Banco Central: [{ data: 'dd/mm/aaaa', v: número }] ou null
async function buscarSerie(s, agora = new Date()) {
  const ini = new Date(agora.getTime() - s.dias * 86400000);
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${s.codigo}/dados?formato=json&dataInicial=${dataBCB(ini)}&dataFinal=${dataBCB(agora)}`;
  try {
    const r = await c.buscar(url, { headers: { Accept: 'application/json' } }, 30000);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const lista = (await r.json()).map(p => ({ data: p.data, v: Number(p.valor) })).filter(p => Number.isFinite(p.v));
    return lista.length >= 5 ? lista : null;
  } catch (e) { c.log('gráfico: Banco Central não respondeu (' + String(e.message).slice(0, 80) + ')'); return null; }
}

// ================================================================== MAPA (IBGE)
const UFS = [
  [11, 'RO', 'Rondônia', 'Porto Velho'], [12, 'AC', 'Acre', 'Rio Branco'], [13, 'AM', 'Amazonas', 'Manaus'], [14, 'RR', 'Roraima', 'Boa Vista'],
  [15, 'PA', 'Pará', 'Belém'], [16, 'AP', 'Amapá', 'Macapá'], [17, 'TO', 'Tocantins', 'Palmas'], [21, 'MA', 'Maranhão', 'São Luís'],
  [22, 'PI', 'Piauí', 'Teresina'], [23, 'CE', 'Ceará', 'Fortaleza'], [24, 'RN', 'Rio Grande do Norte', 'Natal'], [25, 'PB', 'Paraíba', 'João Pessoa'],
  [26, 'PE', 'Pernambuco', 'Recife'], [27, 'AL', 'Alagoas', 'Maceió'], [28, 'SE', 'Sergipe', 'Aracaju'], [29, 'BA', 'Bahia', 'Salvador'],
  [31, 'MG', 'Minas Gerais', 'Belo Horizonte'], [32, 'ES', 'Espírito Santo', 'Vitória'], [33, 'RJ', 'Rio de Janeiro', 'Rio de Janeiro'],
  [35, 'SP', 'São Paulo', 'São Paulo'], [41, 'PR', 'Paraná', 'Curitiba'], [42, 'SC', 'Santa Catarina', 'Florianópolis'],
  [43, 'RS', 'Rio Grande do Sul', 'Porto Alegre'], [50, 'MS', 'Mato Grosso do Sul', 'Campo Grande'], [51, 'MT', 'Mato Grosso', 'Cuiabá'],
  [52, 'GO', 'Goiás', 'Goiânia'], [53, 'DF', 'Distrito Federal', 'Brasília'],
].map(([codigo, sigla, nome, capital]) => ({ codigo, sigla, nome, capital }));

// Acha um nome PRÓPRIO no texto (com maiúscula, palavra inteira, acento opcional). Devolve a posição ou -1.
function posicaoDoNome(texto, nome) {
  const alvo = semAcento(nome).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const m = new RegExp('(^|[^\\p{L}])(' + alvo + ')(?![\\p{L}])', 'u').exec(semAcento(texto));
  return m ? m.index + m[1].length : -1;
}
// Estado (e cidade, se houver) citado na fala (puro, testável). municipios = [{ id, nome }] do estado, se já tiver.
// Regras: 1 estado só na fala (2 estados = notícia de vários lugares: sem mapa). Nome de estado mais longo ganha
// ("Mato Grosso do Sul" não vira "Mato Grosso"). Sem estado, vale capital citada (ex.: "Em Porto Alegre").
// Cidade: exatamente 1 município do estado citado (com maiúscula); nome igual ao do estado fica só como estado.
function localDaCena(cena, cfg = {}, municipios = null) {
  if (!cena) return null;
  const eds = (Array.isArray(cfg.mapas) ? cfg.mapas : ['brasil']).map(norm);
  if (cfg.mapas === false || !eds.includes(norm(cena.editoria))) return null;
  const fala = String(cena.fala || '');
  let achados = UFS.map(u => ({ u, pos: posicaoDoNome(fala, u.nome) })).filter(x => x.pos >= 0);
  achados = achados.filter(x => !achados.some(y => y !== x && y.u.nome.length > x.u.nome.length && y.pos === x.pos));   // MS ganha de MT
  let uf = null, capital = false;
  if (achados.length === 1) uf = achados[0].u;
  else if (!achados.length) {
    const caps = UFS.filter(u => u.capital !== u.nome && posicaoDoNome(fala, u.capital) >= 0);
    if (caps.length === 1) { uf = caps[0]; capital = true; }
  }
  if (!uf) return null;
  const local = { uf: uf.codigo, sigla: uf.sigla, nome_uf: uf.nome, cidade: null, nome_cidade: '' };
  if (capital) { local.nome_cidade = uf.capital; }
  if (Array.isArray(municipios)) {
    const cidades = municipios.filter(m => String(m.nome).length >= 4 && semAcento(m.nome) !== semAcento(uf.nome) && posicaoDoNome(fala, m.nome) >= 0);
    // "São José dos Pinhais" citado: "São José" (se existisse) não conta junto
    const longas = cidades.filter(m => !cidades.some(o => o !== m && o.nome.length > m.nome.length && semAcento(o.nome).includes(semAcento(m.nome))));
    if (longas.length === 1) { local.cidade = longas[0].id; local.nome_cidade = longas[0].nome; }
    else if (capital) { const cap = municipios.find(m => semAcento(m.nome) === semAcento(uf.capital)); if (cap) local.cidade = cap.id; }
  }
  return local;
}

const IBGE = 'https://servicodados.ibge.gov.br/api';
async function jsonIBGE(url) {
  const r = await c.buscar(url, { headers: { Accept: 'application/json' } }, 45000);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const malha = (onde, intra) => `${IBGE}/v3/malhas/${onde}?formato=application/vnd.geo+json&qualidade=intermediaria&intrarregiao=${intra}`;

// ------------------------------------------------------------------ desenho do mapa (puro, testável)
// Transforma as malhas (GeoJSON) em caminhos SVG já na tela, e calcula as 3 câmeras: Brasil inteiro → estado → cidade.
// caixa = [x0, y0, x1, y1] onde o Brasil inteiro cabe. A longitude é achatada como no Brasil (latitude ~15°S).
// 12/12/2026 [motor]: caixa dentro da área segura (robo/visual.js → AREA_SEGURA), acima do título.
function geometriaDoMapa(ufsGeo, munGeo, codUF, codCidade, caixa = [72, 380, 880, 740]) {
  const aneis = g => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  const k0 = Math.cos(15 * Math.PI / 180);
  const bruto = ([lon, lat]) => [lon * k0, -lat];
  const limites = feats => {
    let a = [Infinity, Infinity, -Infinity, -Infinity];
    feats.forEach(f => aneis(f.geometry).forEach(pol => pol.forEach(r => r.forEach(p => {
      const [x, y] = bruto(p); a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)];
    }))));
    return a;
  };
  const B = caixa, bb = limites(ufsGeo.features);
  const s = Math.min((B[2] - B[0]) / (bb[2] - bb[0]), (B[3] - B[1]) / (bb[3] - bb[1]));
  const ox = (B[0] + B[2]) / 2 - s * (bb[0] + bb[2]) / 2, oy = (B[1] + B[3]) / 2 - s * (bb[1] + bb[3]) / 2;
  const tela = p => { const [x, y] = bruto(p); return [ox + s * x, oy + s * y]; };
  // caminho SVG; pula ponto colado no anterior (menos texto, mesmo desenho)
  const caminho = (g, casas, minimo) => aneis(g).map(pol => pol.map(r => {
    const out = []; let ant = null;
    r.forEach(p => { const q = tela(p); if (!ant || Math.hypot(q[0] - ant[0], q[1] - ant[1]) >= minimo) { out.push(q); ant = q; } });
    return out.length > 2 ? 'M' + out.map(q => q[0].toFixed(casas) + ',' + q[1].toFixed(casas)).join('L') + 'Z' : '';
  }).join('')).join('');
  const caixaNaTela = f => { const b = limites([f]); return [ox + s * b[0], oy + s * b[1], ox + s * b[2], oy + s * b[3]]; };
  const camera = (b, folga) => {
    const k = Math.min((B[2] - B[0]) / Math.max(1e-6, b[2] - b[0]), (B[3] - B[1]) / Math.max(1e-6, b[3] - b[1])) * folga;
    return { k: +k.toFixed(4), x: +((B[0] + B[2]) / 2 - k * (b[0] + b[2]) / 2).toFixed(2), y: +((B[1] + B[3]) / 2 - k * (b[1] + b[3]) / 2).toFixed(2) };
  };
  const ufF = ufsGeo.features.find(f => String(f.properties.codarea) === String(codUF));
  if (!ufF) return null;
  const naTela = (cam, x, y) => [+(cam.x + cam.k * x).toFixed(1), +(cam.y + cam.k * y).toFixed(1)];
  const bUF = caixaNaTela(ufF), cam1 = camera(bUF, 0.88);
  const out = {
    estados: ufsGeo.features.map(f => ({ d: caminho(f.geometry, 1, 0.6), alvo: f === ufF })),
    municipios: munGeo ? munGeo.features.map(f => caminho(f.geometry, 2, 0.08)).join('') : '',
    cidade: '', cam0: { k: 1, x: 0, y: 0 }, cam1, cam2: null,
    pUF: naTela(cam1, (bUF[0] + bUF[2]) / 2, (bUF[1] + bUF[3]) / 2), pCid: null,
  };
  const cid = munGeo && codCidade ? munGeo.features.find(f => String(f.properties.codarea) === String(codCidade)) : null;
  if (cid) {
    const b = caixaNaTela(cid), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, r = Math.max(b[2] - b[0], b[3] - b[1], 1);
    out.cidade = caminho(cid.geometry, 2, 0.02);
    out.cam2 = camera([cx - r * 3.2, cy - r * 3.2, cx + r * 3.2, cy + r * 3.2], 1);
    if (out.cam2.k < cam1.k) out.cam2 = cam1;   // cidade enorme (ex.: Altamira): fica no zoom do estado
    out.pCid = naTela(out.cam2, cx, cy);
  }
  return out;
}

// Busca as malhas e o nome dos municípios, e monta o mapa da cena. Devolve { ...local, geo } ou null.
async function mapaDaCena(cena, cfg) {
  if (!localDaCena(cena, cfg)) return null;
  try {
    const uf0 = localDaCena(cena, cfg);
    const muns = await jsonIBGE(`${IBGE}/v1/localidades/estados/${uf0.uf}/municipios`);
    const local = localDaCena(cena, cfg, muns.map(m => ({ id: m.id, nome: m.nome })));
    const [ufsGeo, munGeo] = await Promise.all([jsonIBGE(malha('paises/BR', 'UF')), jsonIBGE(malha('estados/' + local.uf, 'municipio'))]);
    const geo = geometriaDoMapa(ufsGeo, munGeo, local.uf, local.cidade);
    if (!geo) return null;
    if (!geo.cam2) { local.cidade = null; local.nome_cidade = ''; }
    return Object.assign(local, { geo });
  } catch (e) { c.log('mapa: IBGE não respondeu (' + String(e.message).slice(0, 80) + ')'); return null; }
}

// O que a cena ganha: { grafico } ou { mapa } ou null (gráfico tem prioridade). Nunca derruba a produção.
async function extrasDaCena(cena, cfg = {}) {
  try {
    const s = serieDaCena(cena, cfg);
    if (s) {
      const pontos = await buscarSerie(s);
      if (pontos) return { grafico: Object.assign({}, s, { teste: undefined, pontos }) };
    }
    const m = await mapaDaCena(cena, cfg);
    if (m) return { mapa: m };
  } catch (e) { c.log('dados oficiais: ' + String(e.message).slice(0, 100)); }
  return null;
}

module.exports = { SERIES, UFS, serieDaCena, buscarSerie, localDaCena, posicaoDoNome, geometriaDoMapa, mapaDaCena, extrasDaCena };
