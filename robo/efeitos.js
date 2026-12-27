// 🔊 Efeitos sonoros nos cortes. Peça da fábrica (github.com/igorsantanaadm-hub/fabrica, pasta robos/). Mude lá, não aqui: veja o robos/README.md de lá.
// Liga, desliga e volume: config.yml → efeitos_sonoros.
const peca = require('fabrica/robos/efeitos');

// Traduz as cenas do vídeo animado (robo/animacao.js → linhaDoTempo) para a peça (puro, testável).
// A abertura fala da 1ª notícia: conta como parte dela, então notícia séria também cala a abertura.
function cenasParaEfeitos(cenas, roteiro) {
  const lista = roteiro.cenas || [];
  return cenas.map(cn => {
    const daNoticia = lista[cn.tipo === 'gancho' ? 0 : cn.cena];
    const d = daNoticia || {};
    return { inicio: cn.inicioGlobal, grupo: d.noticia == null ? undefined : d.noticia,
      texto: [cn.tipo === 'gancho' ? roteiro.gancho_fala : '', d.fala, d.tela, d.contexto].filter(Boolean).join(' '),
      chamada: cn.chamada ? cn.inicioGlobal + cn.chamada.inicio : null };
  });
}

module.exports = Object.assign({ cenasParaEfeitos }, peca);
