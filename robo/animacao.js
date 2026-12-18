// 🎞️ Vídeo animado do Giro 60 (28/11/2026): legenda palavra por palavra + telas com movimento.
// Cada cena (abertura, cada notícia, fechamento) vira UMA página HTML com uma função setT(t) que desenha o quadro
// do instante t. O Chrome tira um retrato por quadro (24 por segundo) e o FFmpeg junta tudo num MP4 sem som;
// o áudio (voz + trilha) é misturado depois, igual ao caminho antigo (robo/video.js → misturarAudio).
// Sem biblioteca nova: as animações (entrada, pulo do número, troca de foto, zoom) são feitas aqui mesmo.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const c = require('./comum');
const v = require('./visual');

// ================================================================== regras puras (testáveis sem internet)

// Reparte a duração de um trecho de fala entre as palavras, pelo tamanho de cada uma
// (palavra com pontuação no fim ganha um respiro). Devolve [{ p, inicio, fim }] em segundos.
function palavrasComTempo(texto, inicio, duracao) {
  const ps = String(texto || '').split(/\s+/).filter(Boolean);
  if (!ps.length) return [];
  const peso = p => p.replace(/[^\p{L}\p{N}]/gu, '').length + 2 + (/[.,;:!?…]$/.test(p) ? 2 : 0);
  const total = ps.reduce((s, p) => s + peso(p), 0);
  let t = inicio;
  return ps.map((p, i) => {
    const d = duracao * peso(p) / total;
    const w = { p, inicio: Math.round(t * 1000) / 1000, fim: i === ps.length - 1 ? Math.round((inicio + duracao) * 1000) / 1000 : Math.round((t + d) * 1000) / 1000 };
    t += d;
    return w;
  });
}

// TELA FINAL JUNTO DA ÚLTIMA NOTÍCIA (18/12/2026, [motor], item 5 da auditoria). A despedida falada tinha uma tela
// própria e parada (~5 s sem notícia; no loop, corte seco cartão → preto → abertura). Com modo "junto"
// (config.yml → fechamento.modo), os trechos do fechamento viram trechos da ÚLTIMA notícia: a imagem e o título dela
// continuam, a legenda acende a despedida e a "chamada" (texto da tela do fechamento + botão) entra por cima.
// Puro, testável. Não mexe nos segmentos originais (o resumo da semana e o áudio continuam usando os de sempre).
function juntarFechamento(segs, modo) {
  if (modo === 'tela') return segs;
  const ultima = [...segs].reverse().find(s => s.tipo === 'cena');
  if (!ultima) return segs;
  return segs.map(s => s.tipo !== 'fechamento' ? s
    : Object.assign({}, s, { tipo: 'cena', cena: ultima.cena, foto: ultima.foto, zoomGrupo: ultima.zoomGrupo, chamada: s.tela, tela: ultima.tela }));
}

// Junta os segmentos (legendas) em cenas, com tempos LOCAIS (0 = começo da cena).
// fotoDe(seg) → { arquivo, credito } | null · dadosDe(seg) → dados da tela (tela, editoria, destaque, fonte…)
function linhaDoTempo(segs, fotoDe, dadosDe) {
  const cenas = [];
  let t = 0;
  for (const s of segs) {
    let cena = cenas[cenas.length - 1];
    if (!cena || cena.tipo !== s.tipo || cena.cena !== s.cena) {
      cena = { tipo: s.tipo, cena: s.cena, inicioGlobal: t, duracao: 0, legendas: [], fotos: [], dados: dadosDe(s) };
      cenas.push(cena);
    }
    const local = t - cena.inicioGlobal;
    if (s.chamada && !cena.chamada) cena.chamada = { inicio: r3(local), tela: s.chamada };   // a despedida começa aqui
    cena.legendas.push({ texto: s.legenda, inicio: r3(local), fim: r3(local + s.duracao), palavras: palavrasComTempo(s.legenda, local, s.duracao) });
    const foto = fotoDe(s);
    const ultima = cena.fotos[cena.fotos.length - 1];
    if (foto && foto.arquivo) {
      if (ultima && ultima.arquivo === foto.arquivo) ultima.fim = r3(local + s.duracao);
      else cena.fotos.push({ arquivo: foto.arquivo, credito: foto.credito || '', ia: !!foto.ia, video: !!foto.video, inicio: r3(local), fim: r3(local + s.duracao) });
    }
    cena.duracao = r3(cena.duracao + s.duracao);
    t += s.duracao;
  }
  return cenas;
}
const r3 = x => Math.round(x * 1000) / 1000;

// (12/12/2026 [motor]: a contagem do número saiu; mostrava valores falsos no meio da animação.)

// Quantos quadros cada cena ocupa (acumulando, para o vídeo não escorregar do áudio)
function quadrosDasCenas(cenas, fps) {
  return cenas.map(cn => {
    const a = Math.round(cn.inicioGlobal * fps), b = Math.round((cn.inicioGlobal + cn.duracao) * fps);
    return { primeiro: a, quantos: Math.max(1, b - a) };
  });
}

// ================================================================== filmagem (Chrome + FFmpeg)

// Filma todas as cenas num MP4 sem som. Devolve o caminho do arquivo.
async function filmar(cenas, destino, fps = 24) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-anim-'));
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(fps), destino]);
  let erroFF = '';
  ff.stderr.on('data', d => { erroFF += d; });
  const terminou = new Promise((ok, falha) => ff.on('close', cod => cod === 0 ? ok() : falha(new Error('FFmpeg (filmagem): ' + erroFF.slice(0, 300)))));
  // 02/12/2026: se o Chrome der erro, o FFmpeg também falha (fica sem quadros). Sem este catch, o erro do FFmpeg
  // derrubava o robô inteiro, escondia o erro verdadeiro e o plano B (telas paradas) nunca rodava.
  // O erro do FFmpeg continua valendo: é cobrado no "await terminou" lá embaixo.
  terminou.catch(() => {});
  const escrever = buf => new Promise(ok => { if (ff.stdin.write(buf)) ok(); else ff.stdin.once('drain', ok); });
  const nav = await v.abrirNavegador();
  const inicio = Date.now();
  let total = 0;
  try {
    const pag = await nav.newPage({ viewport: { width: v.LARGURA, height: v.ALTURA } });
    const quadros = quadrosDasCenas(cenas, fps);
    for (const [i, cn] of cenas.entries()) {
      const html = path.join(pasta, 'cena' + i + '.html');
      fs.writeFileSync(html, v.htmlAnimado(cn));
      await pag.goto('file://' + html);
      await pag.waitForFunction(() => document.body.dataset.pronto === '1', null, { timeout: 20000 });
      for (let q = 0; q < quadros[i].quantos; q++) {
        await pag.evaluate(t => window.setT(t), q / fps);
        await escrever(await pag.screenshot({ type: 'jpeg', quality: 88 }));
        total++;
      }
    }
  } finally {
    ff.stdin.end();
    await nav.close();
  }
  await terminou;
  c.log('filmagem: ' + total + ' quadros em ' + Math.round((Date.now() - inicio) / 1000) + ' s');
  return destino;
}

module.exports = { palavrasComTempo, juntarFechamento, linhaDoTempo, quadrosDasCenas, filmar };
