// 🖼️ Fotos ilustrativas de banco de imagens (Pexels; reserva: Pixabay). Mesmas chaves do Robô Jararaca.
// Imagem gerada por IA passou a ser permitida em 28/11/2026 (sempre marcada como "Imagem gerada por IA"); este arquivo
// cuida só das fotos de banco, que continuam o padrão. O vídeo mostra "Imagem ilustrativa · Pexels".
// Sem chave ou sem foto que sirva, a cena sai com fundo da cor da editoria: nunca derruba o vídeo.
const fs = require('fs');
const path = require('path');
const c = require('./comum');

const USO = { fotos: 0, sem_foto: 0 };

// tags que reprovam a foto: retrato posado (rosto desconhecido confunde quem lê notícia) e comida fora de contexto
const VETO = ['portrait', 'selfie', 'model', 'fashion', 'wedding', 'bride', 'pancake', 'pancakes', 'cake', 'dessert', 'cookie', 'cookies', 'sweet', 'halloween', 'christmas'];
// palavras da busca que não dizem o assunto: a foto precisa casar com ao menos uma das OUTRAS
const GENERICAS = new Set(('of a an the and with in on at dark table desk empty detail stack interior architecture building facade night day close up view ' +
  'space orbit scene street lights exterior official modern background aerial top shot photo image').split(' '));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// A foto serve? (puro, testável) — tags/descrição da API contra o veto e contra o assunto da busca
function fotoServe(tags, termo) {
  const t = norm(tags);
  const palavras = new Set(t.split(/[^a-z]+/).filter(Boolean));
  if (VETO.some(v => palavras.has(v))) return false;
  const nucleo = norm(termo).split(/[^a-z]+/).filter(w => w && !GENERICAS.has(w));
  if (!nucleo.length) return true;
  const raiz = w => w.replace(/(es|s)$/, '');
  const casa = n => [...palavras].some(p => raiz(p) === raiz(n) || p.startsWith(raiz(n)) || (raiz(n).startsWith(raiz(p)) && p.length >= 4));
  // a palavra principal (a 1ª, o assunto) tem de aparecer, ou pelo menos 2 das outras.
  // Motivo (25/11/2026): "satellite in space orbit" aceitava foto da Lua só por casar "space".
  return casa(nucleo[0]) || nucleo.filter(casa).length >= 2;
}

// Escolhe ao acaso entre as 5 primeiras que servem (assim o 🔁 Refazer traz fotos diferentes)
const sortear = (lista, aleatorio = Math.random) => lista.length ? lista[Math.floor(aleatorio() * Math.min(5, lista.length))] : undefined;

// termos em ordem: o pedido inteiro e depois só as 2 PRIMEIRAS palavras do assunto (a busca larga acha mais;
// as últimas eram o cenário: "satellite in space orbit" virava "space orbit" e trazia a Lua)
function termosDeBusca(termo) {
  const t = String(termo || '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const curto = t.split(' ').filter(w => !GENERICAS.has(norm(w))).slice(0, 2).join(' ');
  return [...new Set([t, curto].filter(Boolean))];
}

async function pexels(termo, evitar) {
  const r = await c.buscar('https://api.pexels.com/v1/search?query=' + encodeURIComponent(termo) + '&orientation=portrait&per_page=20',
    { headers: { Authorization: process.env.PEXELS_API_KEY } }, 30000);
  if (!r.ok) throw new Error('Pexels HTTP ' + r.status);
  const f = sortear(((await r.json()).photos || []).filter(x => !evitar.has('pexels:' + x.id) && fotoServe(x.alt || '', termo)));
  return f && { id: 'pexels:' + f.id, url: f.src.large2x || f.src.large, credito: 'Pexels' + (f.photographer ? ' / ' + f.photographer : '') };
}
async function pixabay(termo, evitar) {
  const r = await c.buscar('https://pixabay.com/api/?key=' + process.env.PIXABAY_API_KEY + '&q=' + encodeURIComponent(termo) +
    '&image_type=photo&orientation=vertical&safesearch=true&per_page=20', {}, 30000);
  if (!r.ok) throw new Error('Pixabay HTTP ' + r.status);
  const f = sortear(((await r.json()).hits || []).filter(x => !evitar.has('pixabay:' + x.id) && fotoServe(x.tags || '', termo)));
  return f && { id: 'pixabay:' + f.id, url: f.largeImageURL || f.webformatURL, credito: 'Pixabay' + (f.user ? ' / ' + f.user : '') };
}

// Procura e baixa uma foto. evitar = ids já usados neste vídeo (para não repetir a mesma foto).
// Devolve { arquivo, credito, id } ou null.
async function buscarFoto(termo, destino, evitar = new Set()) {
  const bancos = [];
  if (process.env.PEXELS_API_KEY) bancos.push(pexels);
  if (process.env.PIXABAY_API_KEY) bancos.push(pixabay);
  if (!bancos.length) { USO.sem_foto++; c.log('sem PEXELS_API_KEY nem PIXABAY_API_KEY: cena sem foto'); return null; }
  for (const t of termosDeBusca(termo)) for (const banco of bancos) {
    try {
      const f = await banco(t, evitar);
      if (!f) continue;
      const r = await c.buscar(f.url, {}, 60000);
      if (!r.ok) continue;
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
      evitar.add(f.id); USO.fotos++;
      return { arquivo: destino, credito: f.credito, id: f.id };
    } catch (e) { c.log('foto "' + t + '": ' + e.message); }
  }
  USO.sem_foto++;
  return null;
}

module.exports = { buscarFoto, fotoServe, termosDeBusca, USO };
