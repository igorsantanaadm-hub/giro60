// 📰 O que é só do GIRO 60 no vídeo longo em tela cheia: cores, regras das cenas e o cartão da direita (número, fato e fontes).
const r = require('../regras'), { COR, corEditoria } = require('../visual');
const EST = { escuro: COR.noite, ouro: COR.amarelo, lacre: COR.vermelho, agua: '#3A86FF', claro: COR.cinza, fonte_titulo: 'Archivo' };

// Fora: peça que dá opinião (carimbo bom/ruim), inventa fala (balão) ou proporção (multidão, barras, termômetro); rosto com
// expressão; bicho que vira ofensa quando fica no lugar de uma pessoa.
const PROIBIR = { especiais: ['selo', 'balao', 'multidao', 'barras', 'termometro'],
  figuras: /(^|-)(name-badge|grinning|smiling|slightly-smiling|laughing|clown|goblin|ogre|devil|imp|alien|robot|poo|ghost|zombie|vampire|thumbs|money-mouth|angry|pouting|frowning|crying|nauseated|vomiting|sneezing|hugging|winking|tongue|zany|star-struck|partying|cowboy|disguised|nerd|monocle|see-no|hear-no|speak-no|monkey|gorilla|orangutan|banana|rat|pig|snake|donkey|supervillain|crown|drunk|kiss|lipstick)(-|$)/ };
const REGRAS = `- É um canal de NOTÍCIAS, factual e neutro. Mostre o FATO (o lugar, o objeto, o documento, o movimento do número), nunca uma opinião sobre ele. Sem piada, ironia ou deboche.
- Pessoa citada na notícia NUNCA aparece como caricatura, bicho ou figura parecida com ela: mostre a função (judge, office-worker, scientist), a instituição (classical-building, hospital, school, factory) ou busts-in-silhouette.
- Crime, investigação e acusação: só objetos neutros (documento, prédio, lupa). Nunca alguém preso, culpado ou fugindo.
- Nada de bandeira, cor ou símbolo de partido. Cédulas só quando a fala fala de dinheiro (use money-bag, coin ou dollar-banknote genéricos).
- grafico "sobe" ou "desce" só quando a fala diz que algo subiu ou caiu. contador só com o número dito na fala.
- Os cenários de sempre servem para lugares reais: cidade, dia, sala, laboratorio, montanhas. espaco e fundo_mar só se a notícia for disso. Para assunto abstrato (lei, regra, economia) use quadro ou raios.`;

// os 2 veículos principais de cada notícia (o diferencial do canal: a checagem aparecendo)
function fonte(n, cfg) {
  if (!n || !n.checagem) return '';
  return [...new Set(r.fontesParaMostrar(n.checagem, n.fontes, cfg.veiculos_extras || []).map(f => r.nomeVeiculo(f.dominio)))].slice(0, 2).join(' · ');
}
const limpo = s => String(s || '').replace(/\*/g, '').trim();
function ficha(tipo, cena, reg, cfg) {
  const caps = new Set(reg.roteiro.cenas.map(x => x.noticia)).size;
  if (tipo === 'gancho') return { etiqueta: 'Resumo da semana', numero: String(caps), texto: 'notícias checadas', fonte: 'Semana de ' + (reg.semana || '') };
  if (tipo === 'fechamento') return { etiqueta: 'Todo domingo', texto: 'O resumo da semana em poucos minutos', fonte: 'Narração por IA · desenhos ilustrativos' };
  const n = (reg.noticias || []).find(x => x.n === cena.noticia), v = fonte(n, cfg);
  return { etiqueta: cena.editoria || 'Notícia', cor: corEditoria(cena.editoria), numero: limpo(cena.destaque), texto: limpo(cena.contexto), fonte: v ? 'Fontes: ' + v : '' };
}
// nome do capítulo na tela: o do roteiro; se ele foi cortado no meio (limite de 40 letras), a manchete da cena
const tituloDoCapitulo = cena => { const t = limpo(cena.capitulo); return t && t.length < 39 ? t : limpo(cena.tela) || t; };
const quadro = () => null;   // aqui toda cena é desenhada; quem tem quadro feito pelo código é o VARzeiro (placar) e o E Você? (pergunta)
module.exports = { EST, PROIBIR, REGRAS, ficha, quadro, tituloDoCapitulo };
