// ✅ Testes do Robô Giro 60 — rodam sem internet e sem chaves. Rodar: npm test
// Se um teste falhar, o workflow para antes de rodar o robô.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const c = require('./comum');
const r = require('./regras');
const agd = require('./agenda');
const k = require('./cliques');
const pa = require('./pautas');
const pr = require('./producao');
const vz = require('./voz');
const v = require('./visual');
const ft = require('./fotos');
const rt = require('./rotina');

let n = 0;
const t = (nome, f) => { f(); n++; console.log('✅ ' + nome); };
const cfg = c.lerConfig();
require('./cotas').CONFIG.ligado = false;   // os testes nunca mexem no dados/cotas.json de verdade

// ------------------------------------------------------------------ um giro de exemplo (3 notícias)
const fonte = (n, dominio, titulo, trecho) => ({ n, dominio, url: 'https://' + dominio + '/materia-' + n, titulo, trecho, completo: '' });
function noticiaTeste(num, editoria, assunto, fontes) {
  return { n: num, manchete: assunto, veiculo: 'g1', link: 'https://g1.globo.com/x', assunto, editoria, nota: 8, fontes,
    checagem: { fato_central: assunto + '.', ressalvas: '', lados: '', data_do_fato: 'hoje', veredito: 'PASSA', motivo: '',
      afirmacoes: [{ texto: assunto, status: 'CONFIRMADO', fontes: fontes.map(f => f.n) }] } };
}
function pautaTeste() {
  const noticias = [
    noticiaTeste(1, 'economia', 'Inflação de outubro fica em 0,4%', [fonte(1, 'g1.globo.com', 'Inflação de outubro é de 0,4%', 'O IPCA subiu 0,4% em outubro, segundo o IBGE.'),
      fonte(2, 'folha.uol.com.br', 'IPCA de outubro: 0,4%', 'A inflação oficial ficou em 0,4% no mês.')]),
    noticiaTeste(2, 'política', 'Senado aprova projeto da reforma do setor elétrico', [fonte(1, 'agenciabrasil.ebc.com.br', 'Senado aprova reforma elétrica', 'Placar de 52 a 18.'),
      fonte(2, 'senado.leg.br', 'Plenário aprova reforma do setor elétrico', 'O projeto teve 52 votos favoráveis.')]),
    noticiaTeste(3, 'esportes', 'Seleção vence amistoso por 2 a 0', [fonte(1, 'ge.globo.com', 'Seleção vence por 2 a 0', 'Gols no segundo tempo.'),
      fonte(2, 'cnnbrasil.com.br', 'Brasil bate rival por 2 a 0', 'Vitória no amistoso.')]),
  ];
  return {
    id: 'G261124-1', criada_em: '2026-11-24T08:37:00.000Z', status: 'aguardando', categoria: 'giro',
    edicao: { nome: 'manhã', texto: '07:30', publicar_em: '2026-11-24T10:30:00.000Z' }, vence_em: '2026-11-24T17:37:00.000Z',
    tema: 'teste', noticias, duracao_estimada: 50, alertas: [], historico: [],
    roteiro: {
      gancho_fala: 'Inflação desacelera: zero vírgula quatro por cento em outubro.', gancho_tela: 'Giro da manhã',
      cenas: [
        { noticia: 1, editoria: 'economia', fala: 'A inflação de outubro ficou em zero vírgula quatro por cento, segundo o IBGE. É a menor taxa para o mês em três anos.', tela: 'Inflação de outubro: 0,4%', imagem_prompt: 'supermarket shelves prices' },
        { noticia: 2, editoria: 'política', fala: 'O Senado aprovou a reforma do setor elétrico por cinquenta e dois votos a dezoito. O texto segue para a Câmara.', tela: 'Senado aprova reforma elétrica', imagem_prompt: 'power lines sunset' },
        { noticia: 3, editoria: 'esportes', fala: 'A seleção brasileira venceu o amistoso por dois a zero, com gols no segundo tempo.', tela: 'Seleção vence por 2 a 0', imagem_prompt: 'soccer stadium night' },
      ],
      fechamento_fala: r.FECHAMENTO_FALA, fechamento_tela: r.FECHAMENTO_TELA,
      titulo: 'Inflação desacelera e Senado aprova reforma | Giro 60', descricao: 'As principais notícias desta terça em 60 segundos.',
      pergunta: 'Qual notícia de hoje mais afeta você? 👇', hashtags: ['noticias', 'economia', 'brasil'],
    },
  };
}

// ================================================================== configuração e datas
t('fábrica: as medidas viram avisos em português; vídeo bom não avisa nada; falha na medição não atrapalha', () => {
  const f = require('./fabrica');
  const bom = { inicio: { medio: 90, max: 250 }, fim: { medio: 60, max: 250 }, parados: [], lufs: -14.3, pico: -2 };
  assert.deepStrictEqual(f.frases(bom), []);
  const ruim = f.frases({ inicio: { medio: 16, max: 31 }, fim: { medio: 16, max: 16 }, parados: [{ inicio: 3, duracao: 6.5 }], lufs: -20, pico: 0.5 }).join(' | ');
  for (const t of ['começa com a tela preta', 'termina com a tela preta', 'parada por 6,5 s', '-20,0 LUFS', 'estourando']) assert.ok(ruim.includes(t), t);
  // parado até o fim: o ffmpeg só escreve o começo
  assert.deepStrictEqual(f.lerParados('freeze_start: 1\nfreeze_duration: 5.5\nfreeze_end: 6.5\nfreeze_start: 20', 27), [{ inicio: 1, duracao: 5.5 }, { inicio: 20, duracao: 7 }]);
  assert.deepStrictEqual(f.lerParados('freeze_start: 24', 27), [], 'menos de 5 s não conta');
  assert.deepStrictEqual(f.avisos('/nao/existe.mp4'), []);
});
t('config.yml: tem os campos que o robô precisa', () => {
  for (const campo of ['modelo', 'edicoes', 'validade_horas', 'noticias_por_giro', 'noticias_minimo', 'candidatas_checadas', 'editorias',
    'fontes', 'duracao_min_seg', 'duracao_max_seg', 'palavras_proibidas'])
    assert.ok(cfg[campo] !== undefined, 'falta "' + campo + '" no config.yml');
  assert.ok(cfg.editorias.length >= 4, 'poucas editorias');
  assert.ok(cfg.fontes.length >= 3 && cfg.fontes.every(f => f.nome && (f.url || f.busca)), 'fonte de notícia sem nome ou sem url/busca');
  assert.ok(cfg.noticias_minimo <= cfg.noticias_por_giro && cfg.noticias_por_giro <= cfg.candidatas_checadas);
  assert.ok(cfg.duracao_min_seg < cfg.duracao_max_seg, 'duração mínima maior que a máxima');
  for (const e of cfg.edicoes) assert.match(String(e.publica), /^\d{2}:\d{2}$/, 'horário da edição ' + e.nome + ' fora do formato HH:MM');
});

t('ID do giro: padrão G<AAMMDD>-<n> no dia de Brasília', () => {
  assert.strictEqual(c.novoId(2, new Date('2026-11-20T15:00:00Z')), 'G261120-2');
  assert.strictEqual(c.novoId(1, new Date('2026-11-21T01:30:00Z')), 'G261120-1');   // 22h30 do dia 20 em Brasília
  assert.ok(c.ID_VALIDO.test('G261120-12'));
  assert.ok(!c.ID_VALIDO.test('S261120-1') && !c.ID_VALIDO.test('../segredo'));
});

t('datas: formato brasileiro', () => {
  assert.strictEqual(c.dataBR(new Date('2026-11-20T15:00:00Z')), '20/11/2026');
  assert.strictEqual(c.horaBR(new Date('2026-11-20T15:07:00Z')), '12h07');
});

t('JSONL: grava, lê e pula linha estragada sem travar', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-'));
  const arq = path.join(pasta, 'dados', 'teste.jsonl');
  assert.deepStrictEqual(c.lerJsonl(arq), []);
  c.acrescentarJsonl(arq, { id: 'G261120-1', assunto: 'inflação' });
  fs.appendFileSync(arq, '{isso não é json\n');
  c.acrescentarJsonl(arq, { id: 'G261120-2', assunto: 'Senado' });
  const linhas = c.lerJsonl(arq);
  assert.strictEqual(linhas.length, 2);
  assert.strictEqual(linhas[1].assunto, 'Senado');
  fs.rmSync(pasta, { recursive: true, force: true });
});

t('Telegram: mensagem longa é dividida em partes de até 3900 caracteres, sem cortar linha', () => {
  const texto = Array(100).fill('x'.repeat(100)).join('\n');
  const partes = c.dividirMensagem(texto);
  assert.ok(partes.length >= 3);
  for (const p of partes) assert.ok(p.length <= 3900);
  assert.strictEqual(partes.join('\n'), texto);
});

t('Telegram: campo vazio não vai no envio de arquivo (vídeo aprovado pelo editor ia com botões "undefined", 02/12)', () => {
  const campos = c.camposDoFormulario({ caption: 'oi', duration: 48, reply_markup: undefined, thumb: null,
    teclado: { inline_keyboard: [[{ text: 'ok', callback_data: 'x' }]] } });
  assert.deepStrictEqual(campos.map(x => x[0]), ['caption', 'duration', 'teclado']);
  assert.strictEqual(campos[1][1], '48');
  assert.strictEqual(JSON.parse(campos[2][1]).inline_keyboard[0][0].text, 'ok');
  assert.ok(!campos.some(([, v]) => v === 'undefined' || v === 'null'));
});

t('segredo: falta de segredo dá erro claro (sem mostrar valor nenhum)', () => {
  delete process.env.SEGREDO_QUE_NAO_EXISTE;
  assert.throws(() => c.segredo('SEGREDO_QUE_NAO_EXISTE'), /falta o segredo SEGREDO_QUE_NAO_EXISTE/);
});

// ================================================================== 🔎 checagem do que viralizou (15/12/2026)
t('viral: largada das 10h37 monta a checagem só na terça, quinta e sábado; os giros não mudam', () => {
  const ter = agd.edicaoDaRodada(cfg, new Date('2026-12-15T13:37:00Z'));   // terça, 10h37
  assert.deepStrictEqual([ter.nome, ter.formato, ter.publicar_em, ter.atrasada], ['checagem do viral', 'viral', '2026-12-15T15:30:00.000Z', false]);
  assert.strictEqual(agd.edicaoDaRodada(cfg, new Date('2026-12-15T14:17:00Z')).formato, 'viral');   // repescagem 11h17
  assert.strictEqual(agd.edicaoDaRodada(cfg, new Date('2026-12-14T13:37:00Z')), null);              // segunda: nada
  assert.strictEqual(agd.edicaoDaRodada(cfg, new Date('2026-12-15T08:37:00Z')).nome, 'manhã');
  assert.strictEqual(agd.edicaoDaRodada(cfg, new Date('2026-12-15T18:37:00Z')).nome, 'noite');
  // fora dos botões de agenda e do /pauta: as edições continuam 2
  assert.deepStrictEqual(agd.edicoes(cfg).map(e => e.texto), ['07:30', '18:30']);
  // botão "Run workflow" com formato viral: o próximo dia dela (terça 15h → quinta 17/12)
  assert.strictEqual(agd.edicaoViral(cfg, new Date('2026-12-15T18:00:00Z'), true).publicar_em, '2026-12-17T15:30:00.000Z');
  assert.strictEqual(agd.edicaoViral(Object.assign({}, cfg, { viral: Object.assign({}, cfg.viral, { ligado: false }) }), new Date('2026-12-15T13:37:00Z')), null);
  // a largada do viral está nas largadas da Cloudflare e no cron de reserva
  assert.ok(cfg.largadas.includes(cfg.viral.largada));
  assert.ok(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'pautas.yml'), 'utf8').includes("'37 13 * * 2,4,6'"));
});

t('viral: regras próprias (1 assunto, 70 a 110 s, agências de checagem) só na pauta do viral', () => {
  const ed = agd.edicaoDaRodada(cfg, new Date('2026-12-15T13:37:00Z'));
  const cv = r.cfgDoFormato(cfg, ed);
  assert.deepStrictEqual([cv.noticias_minimo, cv.cenas_por_noticia, cv.duracao_min_seg, cv.duracao_max_seg], [1, 4, 70, 110]);
  assert.ok(cv.fontes.some(f => f.nome === 'Aos Fatos') && cv.fontes.length === cfg.fontes.length + cfg.viral.fontes.length);
  assert.strictEqual(r.cfgDoFormato(cfg, { edicao: ed }).duracao_max_seg, 110);   // também pela pauta
  assert.strictEqual(r.cfgDoFormato(cfg, { nome: 'noite' }), cfg);                 // giro: nada muda
  assert.strictEqual(r.serieDaEdicao('checagem do viral').nome, 'Checagem do viral');
});

t('viral: o roteiro vira 4 capítulos da MESMA notícia, com o nome de cada capítulo na tela', () => {
  const p = pautaTeste();
  const cap = (fala, destaque) => ({ fala, tela: 'Tela *um*', destaque, contexto: 'c', imagens: ['phone screen'], imagem_ia: 'a phone on a table' });
  const k = pa.arrumarRoteiroViral({ noticia: 2, gancho_fala: 'O Pix vai ser taxado? Calma.', gancho_tela: 'Pix *taxado*?',
    capitulos: [cap('um', ''), cap('dois', 'R$ 5 mil'), cap('três', ''), cap('quatro', ''), cap('cinco sobra', '')],
    titulo: 'Pix taxado? O que é verdade | Giro sessenta', descricao: 'd', pergunta: 'Você recebeu? 👇', hashtags: ['pix'] }, p.noticias);
  assert.strictEqual(k.cenas.length, 4);
  assert.ok(k.cenas.every(x => x.noticia === 2 && x.imagem_prompt === 'phone screen'));
  assert.deepStrictEqual(k.cenas.map(x => x.capitulo), ['O susto', 'A explicação', 'Até onde vai', 'O que muda']);
  assert.strictEqual(k.fechamento_fala, r.SERIES.viral.fala);
  assert.strictEqual(k.titulo, 'Pix taxado? O que é verdade | Giro 60');
  assert.strictEqual(k.formato, 'viral');
  // a notícia conta 1 vez só no giro (as outras ficam de fora)
  const sep = pa.separarNoticias(p.noticias, k);
  assert.deepStrictEqual(sep.usadas.map(n => n.n), [2]);
  // número inventada? cai na 1ª notícia, nunca some
  assert.strictEqual(pa.arrumarRoteiroViral({ noticia: 99, capitulos: [cap('a', '')] }, p.noticias).cenas[0].noticia, p.noticias[0].n);
  // na tela, a etiqueta é o capítulo
  const html = v.htmlAnimado({ tipo: 'cena', duracao: 3, dados: { tela: 'Tela *um*', editoria: 'brasil', capitulo: 'O susto', indice: 1, total: 4 }, legendas: [], fotos: [] });
  assert.ok(html.includes('• O SUSTO'));
  // o asterisco antes do "?" não aparece na tela
  assert.deepStrictEqual(v.palavrasDaManchete('Pix vai ser *taxado*?').map(w => [w.p, w.am]), [['Pix', false], ['vai', false], ['ser', false], ['taxado?', true]]);
});

// ================================================================== edições e agenda
t('edições: pautas das 5h37 são da manhã (7h30); das 15h37 são da noite (18h30)', () => {
  const manha = agd.edicaoDaRodada(cfg, new Date('2026-11-24T08:37:00Z'));      // 5h37 de Brasília
  assert.deepStrictEqual([manha.nome, manha.publicar_em], ['manhã', '2026-11-24T10:30:00.000Z']);
  const noite = agd.edicaoDaRodada(cfg, new Date('2026-11-24T18:37:00Z'));      // 15h37
  assert.deepStrictEqual([noite.nome, noite.publicar_em], ['noite', '2026-11-24T21:30:00.000Z']);
  assert.ok(!manha.atrasada && !noite.atrasada);
  // botão "Run workflow" (e o /pauta): a próxima edição, como antes
  const tarde = agd.proximaEdicao(cfg, new Date('2026-11-25T00:00:00Z'));      // 21h: a próxima é a manhã de amanhã
  assert.deepStrictEqual([tarde.nome, tarde.publicar_em], ['manhã', '2026-11-25T10:30:00.000Z']);
});

t('edições: cron atrasado da manhã NÃO monta o giro da noite (bug de G261205-2/-3 e G261206-2, 07/12)', () => {
  // repescagem das 6h47 que o GitHub atrasou para 7h37: continua sendo a manhã, que já passou → atrasada, não monta nada
  const atrasado = agd.edicaoDaRodada(cfg, new Date('2026-12-05T10:37:00Z'));
  assert.deepStrictEqual([atrasado.nome, atrasado.publicar_em, atrasado.atrasada], ['manhã', '2026-12-05T10:30:00.000Z', true]);
  // às 7h15 também é tarde (menos de 20 min para as 7h30); às 6h47 ainda dá
  assert.strictEqual(agd.edicaoDaRodada(cfg, new Date('2026-12-05T10:15:00Z')).atrasada, true);
  assert.strictEqual(agd.edicaoDaRodada(cfg, new Date('2026-12-05T09:47:00Z')).atrasada, false);
  // às 11h (meio do dia), nunca a noite: na sexta é a rodada da manhã (atrasada); no sábado é a da checagem do viral (15/12)
  assert.strictEqual(agd.edicaoDaRodada(cfg, new Date('2026-12-04T13:00:00Z')).nome, 'manhã');
  assert.strictEqual(agd.edicaoDaRodada(cfg, new Date('2026-12-05T14:00:00Z')).nome, 'checagem do viral');
  // a largada da Cloudflare pode chegar uns segundos antes das 15h37: já vale a noite
  const cedo = agd.edicaoDaRodada(cfg, new Date('2026-12-05T18:36:50Z'));
  assert.deepStrictEqual([cedo.nome, cedo.publicar_em, cedo.atrasada], ['noite', '2026-12-05T21:30:00.000Z', false]);
  // repescagem da noite atrasada para depois da meia-noite: ainda é a noite de ontem, atrasada (nunca a manhã seguinte)
  const madrugada = agd.edicaoDaRodada(cfg, new Date('2026-12-06T03:30:00Z'));   // 0h30 de 06/12
  assert.deepStrictEqual([madrugada.nome, madrugada.publicar_em, madrugada.atrasada], ['noite', '2026-12-05T21:30:00.000Z', true]);
  // sem largadas no config: regra antiga (próxima edição)
  const semLargada = agd.edicaoDaRodada(Object.assign({}, cfg, { largadas: [] }), new Date('2026-12-05T10:37:00Z'));
  assert.deepStrictEqual([semLargada.nome, semLargada.atrasada], ['noite', false]);
  // o editor que descarta um giro pede outro da MESMA edição (origem "editor" não força a próxima edição)
  const wf = require('js-yaml').load(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'pautas.yml'), 'utf8'));
  assert.strictEqual(wf.on.workflow_dispatch.inputs.origem.default, 'manual');
  assert.ok(fs.readFileSync(path.join(__dirname, 'pautas.js'), 'utf8').includes("dispararWorkflow('pautas.yml', { origem: 'editor' })"));
  assert.ok(/inputs\.origem != 'editor'/.test(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'pautas.yml'), 'utf8')));
});

t('agenda: entende horário escrito no fuso de Brasília', () => {
  const agora = new Date('2026-11-20T15:00:00Z');   // sexta 20/11, 12h00 de Brasília
  assert.strictEqual(agd.interpretarHorario('19h', agora).iso, '2026-11-20T22:00:00.000Z');
  assert.strictEqual(agd.interpretarHorario('9h', agora).iso, '2026-11-21T12:00:00.000Z');
  assert.strictEqual(agd.interpretarHorario('amanhã 8h30', agora).iso, '2026-11-21T11:30:00.000Z');
  assert.strictEqual(agd.interpretarHorario('25/12 9:15', agora).iso, '2026-12-25T12:15:00.000Z');
  assert.ok(agd.interpretarHorario('qualquer hora', agora).erro);
  assert.ok(agd.interpretarHorario('31/02 9h', agora).erro);
});

t('agenda: próximo horário de edição livre pula o que já está agendado', () => {
  const agora = new Date('2026-11-24T12:00:00Z');   // 9h: a manhã já passou
  const noite = agd.proximoLivre(cfg, [], agora);
  assert.strictEqual(noite, '2026-11-24T21:30:00.000Z');
  assert.strictEqual(agd.proximoLivre(cfg, [noite], agora), '2026-11-25T10:30:00.000Z');
  assert.strictEqual(agd.quandoHora(7, agora, 30), '2026-11-25T10:30:00.000Z');
});

// ================================================================== coleta e regras de checagem
t('feed do UOL: data em português e acento em ISO-8859-1 (antes o feed inteiro era ignorado)', () => {
  const rg = require('./regras');
  const item = d => '<item><title><![CDATA[Preço à vista]]></title><link><![CDATA[https://noticias.uol.com.br/a.htm]]></link><pubDate>' + d + '</pubDate></item>';
  const lido = d => (rg.lerRss(item(d), 'UOL Notícias')[0] || {}).data;
  assert.strictEqual(lido('Seg, 21 Dez 2026 22:04:21 -0300'), Date.parse('2026-12-22T01:04:21Z'));
  assert.strictEqual(lido('Sáb, 05 Set 2026 10:00:00 -0300'), Date.parse('2026-09-05T13:00:00Z'));
  for (const m of ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']) assert.ok(lido('Ter, 02 ' + m + ' 2026 10:00:00 -0300'), m);
  assert.strictEqual(lido('Mon, 21 Dec 2026 22:04:21 GMT'), Date.parse('2026-12-21T22:04:21Z'), 'inglês continua igual');
  assert.strictEqual(lido('2026-12-21T22:04:21Z'), Date.parse('2026-12-21T22:04:21Z'));
  assert.strictEqual(lido('sem data'), undefined);
});
t('RSS: lê título, link, data e veículo; tira " - Veículo" do título e pula rede social', () => {
  const xml = '<rss><channel>' +
    '<item><title>Senado aprova reforma &amp; segue &#8220;rápido&#8221; - g1</title><link>https://g1.globo.com/a</link>' +
    '<pubDate>Tue, 24 Nov 2026 08:00:00 GMT</pubDate><source url="https://g1.globo.com">g1</source></item>' +
    '<item><title><![CDATA[Dólar cai 1%]]></title><link>https://x.com/b</link><pubDate>Tue, 24 Nov 2026 07:00:00 GMT</pubDate><source>X</source></item>' +
    '<item><title>Sem data</title><link>https://a.com</link></item></channel></rss>';
  const itens = r.lerRss(xml, 'Feed');
  assert.strictEqual(itens.length, 1);
  assert.strictEqual(itens[0].titulo, 'Senado aprova reforma & segue “rápido”');
  assert.strictEqual(itens[0].veiculo, 'g1');
  assert.strictEqual(itens[0].dominioVeiculo, 'g1.globo.com', 'o site do veículo vem do <source url>: é o que a regra de fontes usa');
  assert.ok(r.ehReconhecido(itens[0].dominioVeiculo));
  assert.strictEqual(itens[0].data, Date.parse('2026-11-24T08:00:00Z'));
});

t('coleta: rodízio entre os feeds (um feed grande não toma todas as vagas)', () => {
  assert.deepStrictEqual(r.intercalar([['a1', 'a2', 'a3'], ['b1'], [], ['c1', 'c2']]), ['a1', 'b1', 'c1', 'a2', 'c2', 'a3']);
  assert.deepStrictEqual(r.intercalar([]), []);
});

t('coleta: coluna, horóscopo e publicidade nunca viram notícia', () => {
  assert.ok(r.naoENoticia('VÍDEOS: Bom Dia DF de terça-feira'));
  assert.ok(r.naoENoticia('Horóscopo do dia: veja o seu signo'));
  assert.ok(r.naoENoticia('Opinião: o governo errou'));
  assert.ok(r.naoENoticia('Conteúdo patrocinado: conheça o novo carro'));
  assert.ok(!r.naoENoticia('Senado aprova reforma do setor elétrico'));
});

t('sites: redes sociais não contam; .gov.br e .leg.br são oficiais; subdomínios contam como 1 veículo', () => {
  assert.ok(r.naoConta('pt.wikipedia.org') && r.naoConta('instagram.com') && !r.naoConta('g1.globo.com'));
  assert.ok(r.naoConta('bcharts.com.br', ['bcharts.com.br']));
  assert.ok(r.ehOficial('www12.senado.leg.br') && r.ehOficial('agenciagov.ebc.gov.br') && r.ehOficial('ibge.gov.br'));
  assert.ok(!r.ehOficial('g1.globo.com'));
  assert.strictEqual(r.grupoSite('g1.globo.com'), r.grupoSite('oglobo.globo.com'));
  assert.strictEqual(r.nomeVeiculo('www.folha.uol.com.br'), 'Folha');
  assert.strictEqual(r.nomeVeiculo('ge.globo.com'), 'ge');
});

t('checagem: 2 veículos independentes confirmam; 1 veículo só rebaixa e derruba o fato central', () => {
  // 28/12/2026: R7 (fora da lista de fontes únicas confiáveis) em 2 sites do mesmo grupo ainda é 1 veículo só
  const fontes = [fonte(1, 'r7.com', 'A', 'texto um'), fonte(2, 'noticias.r7.com', 'B', 'texto dois'), fonte(3, 'folha.uol.com.br', 'C', 'texto três'), fonte(4, 'g1.globo.com', 'D', 'texto quatro')];
  const so1 = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [1, 2] }] }, fontes);
  assert.strictEqual(so1.afirmacoes[0].status, 'FONTE ÚNICA');
  assert.strictEqual(so1.veredito, 'NÃO PUBLICAR');
  const dois = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [4, 3] }] }, fontes);
  assert.strictEqual(dois.veredito, 'PASSA');
  assert.deepStrictEqual(dois.afirmacoes[0].veiculos, ['g1', 'Folha']);
});

t('checagem: 2 veículos independentes com o mínimo de RECONHECIDOS do config; site desconhecido nunca confirma sozinho', () => {
  const fontes = [fonte(1, 'g1.globo.com', 'A', 'um'), fonte(2, 'oglobo.globo.com', 'B', 'dois'), fonte(3, 'agendadopoder.com.br', 'C', 'três'),
    fonte(4, 'folha.uol.com.br', 'D', 'quatro'), fonte(5, 'vietnam.vn', 'E', 'cinco')];
  const caso = (ns, minimo) => r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: ns }] }, fontes, [], minimo);
  // valem em qualquer configuração
  assert.strictEqual(caso([3, 5]).veredito, 'NÃO PUBLICAR', '2 sites desconhecidos não confirmam');
  assert.strictEqual(caso([1, 2]).afirmacoes[0].independentes, 1, 'g1 + O Globo são o mesmo grupo: 1 veículo só');
  assert.strictEqual(caso([1, 2]).veredito, 'PASSA', '…mas é fonte única confiável (28/12/2026)');
  assert.strictEqual(caso([1, 4]).veredito, 'PASSA', 'g1 + Folha confirmam');
  assert.strictEqual(caso([1, 4, 5]).afirmacoes[0].reconhecidos, 2);
  // padrão (26/11): 1 reconhecido + outro veículo independente confirma
  assert.strictEqual(caso([1, 2, 3]).veredito, 'PASSA', 'globo + outro site independente: com mínimo 1, passa');
  // rigor máximo (config veiculos_reconhecidos_minimo: 2)
  assert.strictEqual(caso([1, 2, 3], 2).veredito, 'NÃO PUBLICAR', 'com mínimo 2, precisa de 2 grupos reconhecidos');
  assert.strictEqual(cfg.veiculos_reconhecidos_minimo, 1);
  const comExtra = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [1, 3] }] }, fontes, ['agendadopoder.com.br']);
  assert.strictEqual(comExtra.veredito, 'PASSA', 'veículo acrescentado em config.yml → veiculos_extras passa a contar');
  assert.ok(r.ehReconhecido('www.reuters.com') && !r.ehReconhecido('mancheterio.com.br'));
});

t('fontes para o público: só veículos reconhecidos ou oficiais aparecem (site desconhecido conta, mas não aparece)', () => {
  const fontes = [fonte(1, 'vietnam.vn', 'A', 'um'), fonte(2, 'exame.com', 'B', 'dois'), fonte(3, 'noticias.uol.com.br', 'C', 'três')];
  const checagem = { afirmacoes: [{ status: 'CONFIRMADO', fontes: [1, 2, 3] }] };
  assert.deepStrictEqual(r.fontesParaMostrar(checagem, fontes).map(f => f.dominio), ['exame.com', 'noticias.uol.com.br']);
  // sem nenhum reconhecido (não deveria ter passado na checagem), mostra o que tiver
  assert.strictEqual(r.fontesParaMostrar({ afirmacoes: [{ status: 'CONFIRMADO', fontes: [1] }] }, fontes).length, 1);
});

t('coleta: episódio de podcast não vira notícia', () => {
  assert.ok(r.naoENoticia('Covid: o crescimento acelerado no número de casos - O Assunto #1852'));
  assert.ok(r.naoENoticia('Ep. 45: a eleição americana'));
  assert.ok(!r.naoENoticia('Lula assina 25 decretos'));
});

t('checagem: texto de agência republicado em 2 sites conta como 1; fonte oficial confirma sozinha; veto da IA vale', () => {
  const igual = 'Brasília - O Senado aprovou nesta terça-feira o projeto que reorganiza o setor elétrico, com 52 votos a favor e 18 contra.';
  const fontes = [fonte(1, 'istoe.com.br', 'Senado aprova', igual), fonte(2, 'terra.com.br', 'Senado aprova', igual), fonte(3, 'senado.leg.br', 'Plenário aprova', 'outro texto')];
  const agencia = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [1, 2] }] }, fontes);
  assert.strictEqual(agencia.veredito, 'NÃO PUBLICAR');
  const oficial = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [3] }] }, fontes);
  assert.strictEqual(oficial.veredito, 'PASSA');
  // 28/12/2026: fonte única confiável aprova; fonte única comum continua precisando de um 2º veículo
  const fConf = [{ n: 1, dominio: 'g1.globo.com', titulo: 'a' }, { n: 2, dominio: 'blogqualquer.com.br', titulo: 'b' }, { n: 3, dominio: 'meusite.com.br', titulo: 'c' }];
  const conf = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'FONTE ÚNICA', fontes: [1] }] }, fConf);
  assert.strictEqual(conf.veredito, 'PASSA'); assert.strictEqual(conf.afirmacoes[0].status, 'CONFIRMADO'); assert.ok(conf.afirmacoes[0].fonte_unica_confiavel);
  const comum = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [2] }] }, fConf);
  assert.strictEqual(comum.veredito, 'NÃO PUBLICAR'); assert.strictEqual(comum.afirmacoes[0].status, 'FONTE ÚNICA');
  const extraConf = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [3] }] }, fConf, [], 1, ['meusite.com.br']);
  assert.strictEqual(extraConf.veredito, 'PASSA', 'nome a mais no config.yml vale');
  const vetoConf = r.aplicarRegras({ veredito: 'NÃO PUBLICAR', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [1] }] }, fConf);
  assert.strictEqual(vetoConf.veredito, 'NÃO PUBLICAR', 'o veto da IA continua valendo');
  n++; console.log('✅ checagem: fonte única confiável aprova; fonte única comum não; veto da IA vale');
  const veto = r.aplicarRegras({ veredito: 'NÃO PUBLICAR', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [1, 3] }] }, fontes);
  assert.strictEqual(veto.veredito, 'NÃO PUBLICAR');
  const inventada = r.aplicarRegras({ veredito: 'PASSA', afirmacoes: [{ texto: 'x', status: 'CONFIRMADO', fontes: [9] }] }, fontes);
  assert.strictEqual(inventada.veredito, 'NÃO PUBLICAR');
});

t('assunto repetido: mesma notícia com outras palavras é barrada; outra notícia não', () => {
  assert.ok(r.mesmoAssunto('Senado aprova reforma do setor elétrico', 'Reforma do setor elétrico é aprovada pelo Senado'));
  assert.ok(!r.mesmoAssunto('Senado aprova reforma do setor elétrico', 'Seleção vence amistoso contra o Japão'));
  const lista = [{ titulo: 'Senado aprova reforma elétrica', trecho: 'reforma do setor elétrico' }, { titulo: 'Receita de bolo', trecho: 'farinha' }];
  assert.strictEqual(r.relevantes(lista, 'Senado aprova reforma do setor elétrico').length, 1);
  assert.ok(r.emPortugues('O governo anunciou nesta terça que a taxa de juros não vai mudar até o fim do ano'));
  assert.ok(!r.emPortugues('The government announced on Tuesday that interest rates will not change'));
});

t('montar o giro: até N notícias, no máximo 2 da mesma editoria, sem assunto repetido; completa se faltar', () => {
  const a = (assunto, editoria) => ({ assunto, manchete: assunto, editoria });
  const lista = [a('Inflação de outubro fica em 0,4%', 'economia'), a('Dólar cai e fecha em R$ 5', 'economia'), a('Petrobras anuncia dividendos', 'economia'),
    a('Inflação oficial de outubro é 0,4%', 'economia'), a('Senado aprova reforma', 'política'), a('Seleção vence amistoso', 'esportes')];
  const giro = r.escolherNoticias(lista.map(x => Object.assign({}, x)), 4);
  assert.deepStrictEqual(giro.map(x => x.assunto), ['Inflação de outubro fica em 0,4%', 'Dólar cai e fecha em R$ 5', 'Senado aprova reforma', 'Seleção vence amistoso']);
  assert.deepStrictEqual(giro.map(x => x.n), [1, 2, 3, 4]);
  // só economia disponível: completa com a 3ª de economia (melhor do que giro curto)
  const so = r.escolherNoticias([a('Dólar cai', 'economia'), a('Bolsa sobe', 'economia'), a('Petrobras lucra', 'economia')], 3);
  assert.strictEqual(so.length, 3);
});

t('ordem de checagem: equilibra editorias antes de gastar crédito com a 3ª da mesma', () => {
  const x = (titulo, editoria) => ({ titulo, editoria });
  const ordem = pa.ordemDeChecagem([x('a', 'economia'), x('b', 'economia'), x('c', 'economia'), x('d', 'mundo')], 3);
  assert.deepStrictEqual(ordem.map(o => o.titulo), ['a', 'b', 'd']);
});

// ================================================================== roteiro e travas
t('roteiro: duração estimada pela quantidade de palavras', () => {
  assert.strictEqual(r.estimarDuracao({ gancho_fala: 'um dois três quatro cinco', cenas: [{ fala: 'seis sete oito nove dez' }], fechamento_fala: '' }), 6);
});

t('travas: giro certo passa sem alerta de número, opinião ou cena faltando', () => {
  const p = pautaTeste();
  const alertas = r.travas(p.roteiro, p.noticias, Object.assign({}, cfg, { duracao_min_seg: 10 }));
  assert.deepStrictEqual(alertas, []);
});

t('travas: algarismo na fala, número inventado na tela, opinião e notícia sem cena dão alerta', () => {
  const p = pautaTeste();
  assert.deepStrictEqual(r.travas(Object.assign({}, p.roteiro, { cenas: p.roteiro.cenas.map((c, i) => i ? c : Object.assign({}, c, { fala: 'Os casos de Covid-19 subiram.' })) }), p.noticias, Object.assign({}, cfg, { duracao_min_seg: 10 })), [], 'Covid-19 não é número na fala');
  p.roteiro.cenas[0].fala = 'A inflação foi de 0,4% em outubro, um absurdo.';
  p.roteiro.cenas[1].tela = 'Senado aprova por 60 votos';
  p.roteiro.cenas.pop();
  const alertas = r.travas(p.roteiro, p.noticias, cfg).join(' | ');
  assert.ok(alertas.includes('algarismo'), alertas);
  assert.ok(alertas.includes('número 60'), alertas);
  assert.ok(alertas.includes('"absurdo"'), alertas);
  assert.ok(alertas.includes('só 2 notícia(s) no roteiro'), alertas);
});

// ================================================================== conteúdo, fase 1 (25/11)
t('abertura: lista ("X, Y e mais") e abertura longa dão alerta; 1 fato curto passa', () => {
  const base = pautaTeste();
  const al = g => r.travas(Object.assign({}, base.roteiro, { gancho_fala: g }), base.noticias, Object.assign({}, cfg, { duracao_min_seg: 10 })).join(' | ');
  assert.ok(al('Governo demite policial, casos de covid sobem e mais no Giro 60.').includes('forma de lista'));
  assert.ok(al('Inflação desacelera e Senado aprova reforma e mais coisas hoje no país.').includes('abertura longa'));
  assert.strictEqual(al('Covid volta a subir: dezessete mil casos por semana.'), '');
});

t('roteiro flexível: a IA escolhe 3 a 5 na ordem de impacto; o código tira repetida e inventada, põe fechamento da série', () => {
  const p = pautaTeste();
  const k = pa.arrumarRoteiro({ gancho_fala: 'x', cenas: [
    { noticia: 3, fala: 'a', tela: 'a', imagens: ['soccer stadium', 'football fans', 'trophy', 'extra'], destaque: '2 a 0' },
    { noticia: 1, fala: 'b', tela: 'b', imagem_prompt: 'supermarket' },
    { noticia: 3, fala: 'repetida', tela: 'c', imagens: ['x'] },
    { noticia: 9, fala: 'inventada', tela: 'd', imagens: ['y'] }] }, p.noticias, r.serieDaEdicao('noite'));
  assert.deepStrictEqual(k.cenas.map(x => x.noticia), [3, 1], 'mantém a ordem de impacto da IA, sem repetida nem inventada');
  assert.deepStrictEqual(k.cenas[0].imagens, ['soccer stadium', 'football fans', 'trophy']);
  assert.strictEqual(k.cenas[0].imagem_prompt, 'soccer stadium');
  assert.deepStrictEqual(k.cenas[1].imagens, ['supermarket']);
  assert.strictEqual(k.serie, 'Resumo do dia');
  assert.ok(k.fechamento_fala.includes('resumo do dia') && k.fechamento_fala.includes('Amanhã cedo'));
  assert.strictEqual(r.serieDaEdicao('manhã').nome, 'Giro da manhã');
  const sep = pa.separarNoticias(p.noticias, k);
  assert.deepStrictEqual(sep.usadas.map(n => n.n), [3, 1]);
  assert.deepStrictEqual(sep.fora.map(n => n.n), [2]);
});

t('seleção: no máximo 1 notícia de violência por giro (na escolha e na ordem de checagem)', () => {
  const a = (assunto, editoria, violencia) => ({ assunto, manchete: assunto, editoria, violencia });
  const giro = r.escolherNoticias([a('Ataque em escola deixa feridos', 'Brasil', true), a('Guerra: bombardeio em cidade', 'mundo', true),
    a('Inflação de outubro fica em 0,4%', 'economia', false), a('Vacina nova contra dengue aprovada', 'saúde e ciência', false)], 4);
  assert.strictEqual(giro.filter(x => x.violencia).length, 1);
  assert.strictEqual(giro.length, 3);
  const ordem = pa.ordemDeChecagem([{ titulo: 'a', editoria: 'Brasil', violencia: true }, { titulo: 'b', editoria: 'mundo', violencia: true },
    { titulo: 'c', editoria: 'economia' }], 3);
  assert.deepStrictEqual(ordem.map(o => o.titulo), ['a', 'c', 'b']);
});

t('fotos por notícia: 1 a cada ~5 s (até 3), trocando no começo de uma legenda; o zoom recomeça a cada foto', () => {
  const seg = (tipo, cena, duracao) => ({ tipo, cena, duracao });
  const segs = [seg('gancho', -1, 2), seg('cena', 0, 4), seg('cena', 0, 4), seg('cena', 0, 4), seg('cena', 1, 3), seg('cena', 2, 30), seg('fechamento', -2, 3)];
  const n = pr.planoDeFotos(segs);
  assert.deepStrictEqual([n.get(0), n.get(1), n.get(2)], [2, 1, 3]);
  assert.deepStrictEqual(segs.map(s => s.foto), [0, 0, 0, 1, 0, 0, 0]);
  pr.calcularZoom(segs);
  assert.strictEqual(segs[3].zoomGrupo, '0-1');
  assert.ok(segs[3].zoomInicio === 0 || segs[3].zoomInicio === 1, 'foto nova começa o zoom do zero');
});

t('visual: destaque grande, fonte na tela e nome da série na abertura', () => {
  const h = v.htmlTela('cena', { tela: 'Covid volta a subir', destaque: '17 mil', fonte: 'g1 · Folha', imagem: '/tmp/f.jpg', credito: 'Pexels', editoria: 'saúde e ciência', indice: 1, total: 4 });
  assert.ok(h.includes('<div class="destaque">17 mil</div>') && h.includes('Fonte: g1 · Folha'));
  assert.ok(v.htmlTela('cena', { tela: 'x', destaque: 'Reforma da previdência aprovada', indice: 1, total: 1 }).includes('font-size:54px'), 'destaque longo diminui');
  const sem = v.htmlTela('cena', { tela: 'x', fonte: 'Agência Brasil', indice: 2, total: 4 });
  assert.ok(sem.includes('Fonte: Agência Brasil') && !sem.includes('class="destaque"'));
  assert.ok(v.htmlTela('gancho', { tela: 'x', serie: 'Resumo do dia' }).includes('>Resumo do dia<'));
  assert.ok(!v.htmlTela('cena', { tela: 'x', destaque: '<b>oi</b>', indice: 1, total: 1 }).includes('<b>oi</b>'), 'destaque é texto, nunca HTML');
});

t('nome do canal: "Giro sessenta" vira "Giro 60" no título, na tela e na fala', () => {
  const k = r.nomeDoCanal({ titulo: 'PM demitido | Giro sessenta', gancho_fala: 'Tudo no giro sessenta.', cenas: [{ fala: 'x', tela: 'Giro Sessenta hoje' }] });
  assert.strictEqual(k.titulo, 'PM demitido | Giro 60');
  assert.strictEqual(k.gancho_fala, 'Tudo no Giro 60.');
  assert.strictEqual(k.cenas[0].tela, 'Giro 60 hoje');
});

t('números: formatos brasileiro e inglês são entendidos', () => {
  assert.deepStrictEqual([...r.numeros('1.000 pessoas, 3,5% e 2,000 metros')], [1000, 3.5, 2000]);
});

// ================================================================== legenda
t('legenda por rede: lista as manchetes, veículos sem link no Instagram, link no YouTube, aviso de IA e #giro60', () => {
  const p = pautaTeste();
  const ig = r.legendaRede(p, 'instagram'), yt = r.legendaRede(p, 'youtube');
  assert.ok(ig.startsWith(p.roteiro.titulo) && !yt.includes(p.roteiro.titulo));
  assert.ok(ig.includes('• Inflação de outubro: 0,4%') && ig.includes('• Seleção vence por 2 a 0'));
  assert.ok(ig.includes('Fontes: g1, Folha, Agência Brasil, Senado, CNN Brasil'), ig);
  assert.ok(!ig.includes('https://') && yt.includes('https://g1.globo.com/materia-1'));
  // g1 e ge são do mesmo grupo (globo.com): aparece uma vez só
  assert.strictEqual((ig.match(/\bg1\b/g) || []).length, 1);
  for (const l of [ig, yt]) assert.ok(l.includes(r.AVISO_IA) && l.includes('#giro60') && l.length <= 2200);
  assert.deepStrictEqual(r.hashtagsFinais(['#Notícias', 'brasil', 'Giro60']), ['#Notícias', '#brasil', '#Giro60']);
});

// ================================================================== Telegram e cliques
t('Telegram: mensagem do giro mostra edição, validade, cada notícia com checagem e fontes, roteiro e alertas', () => {
  const p = pautaTeste();
  p.alertas = ['teste de alerta'];
  p.duracao_estimada = 52;
  const msg = pa.formatarPauta(p);
  for (const trecho of ['edição da manhã', 'Vale até', '1️⃣ [economia]', '✅ Inflação', 'g1 https://g1.globo.com/materia-1', 'ABERTURA:', 'FIM:', '⚠️ Alertas', 'teste de alerta'])
    assert.ok(msg.includes(trecho), 'faltou "' + trecho + '"');
});

t('cliques: só aceita botões no formato certo (prefixo G)', () => {
  assert.deepStrictEqual(k.lerCallback('ap|G261124-1'), { acao: 'ap', id: 'G261124-1' });
  assert.strictEqual(k.lerCallback('ap|S261124-1'), null);
  assert.strictEqual(k.lerCallback('xx|G261124-1'), null);
  assert.strictEqual(k.lerCallback('ap|../../x'), null);
});

t('cliques: aprovar grava as notícias (com fontes) e pede o vídeo; descartar fecha o giro', () => {
  const p = pautaTeste();
  const res = k.aplicarAcao(p, 'ap', '06h10', '2026-11-24T09:10:00.000Z');
  assert.strictEqual(p.status, 'aprovada');
  assert.ok(res.produzir && pr.precisaVideo(p, '2026-11-24T09:10:00.000Z'));
  const noticias = res.registros.filter(x => x.arquivo === 'noticias');
  assert.strictEqual(noticias.length, 3);
  assert.deepStrictEqual(noticias[0].dados.fontes.map(f => f.veiculo), ['g1', 'Folha']);
  assert.ok(res.registros.some(x => x.arquivo === 'temas' && x.dados.status === 'no_giro'));
  assert.ok(k.aplicarAcao(p, 'de', '06h11').aviso.includes('já aprovada'));
  const d = pautaTeste();
  k.aplicarAcao(d, 'de', '06h10', '2026-11-24T09:10:00.000Z');
  assert.strictEqual(d.status, 'descartada');
  assert.ok(k.aplicarAcao(null, 'ap', '06h10').aviso.includes('não encontrada'));
});

t('cliques: giro vencido não é aprovado nem publicado (notícia velha)', () => {
  const p = pautaTeste();
  assert.ok(k.aplicarAcao(p, 'ap', '15h00', '2026-11-24T18:00:00.000Z').aviso.includes('venceu'));
  assert.strictEqual(p.status, 'aguardando');
  const pronto = Object.assign(pautaTeste(), { status: 'video_aprovado', video: {} });
  assert.ok(k.aplicarAcao(pronto, 'pb', '15h00', '2026-11-24T18:00:00.000Z').aviso.includes('venceu'));
  assert.ok(k.aplicarAcao(pronto, 'pb', '06h50', '2026-11-24T09:50:00.000Z').publicar);
  // agendar para depois da validade é recusado
  const tarde = k.aplicarAcao(pronto, 'a2', '06h50', '2026-11-24T09:50:00.000Z', { cfg, ocupados: [] });   // noite 18h30 > vence 14h37
  assert.ok(tarde.aviso && tarde.aviso.includes('validade'));
  assert.strictEqual(pronto.agendado, undefined);
});

t('publicação: 📅 agenda no horário da edição do giro; cancelar tira o agendamento', () => {
  const p = Object.assign(pautaTeste(), { status: 'video_aprovado', video: {} });
  const res = k.aplicarAcao(p, 'a3', '06h50', '2026-11-24T09:50:00.000Z', { cfg, ocupados: [] });
  assert.strictEqual(p.agendado, '2026-11-24T10:30:00.000Z');
  assert.strictEqual(res.agenda, p.agendado);
  const r0 = k.aplicarAcao(p, 'a0', '06h55', '2026-11-24T09:55:00.000Z');
  assert.strictEqual(p.agendado, undefined);
  assert.strictEqual(r0.agenda, null);
  const teclado = k.AGENDA('G261124-1', 'ter., 24/11, 07:30 (edição)', agd.edicoes(cfg));
  assert.deepStrictEqual(teclado.inline_keyboard[1].map(b => b.text), ['🌅 07:30', '🌆 18:30', '⌨️ Outro']);
});

t('cliques: ajustar abre o submenu; "cena 2: ..." troca a busca da foto; resposta de horário é entendida', () => {
  const p = pautaTeste();
  assert.strictEqual(k.aplicarAcao(p, 'aj', '06h10').botoes, 'submenu');
  assert.ok(k.aplicarAcao(p, 'gc', '06h10').reescrever.includes('abertura'));
  assert.ok(k.trocarImagem(p, 'cena 2: wind turbines').includes('cena 2'));
  assert.strictEqual(p.roteiro.cenas[1].imagem_prompt, 'wind turbines');
  assert.ok(k.trocarImagem(p, 'abertura: newspaper').includes('abertura'));
  assert.strictEqual(p.roteiro.cenas[0].imagem_prompt, 'newspaper');
  assert.ok(k.trocarImagem(p, 'cena 9: x').includes('não achei'));
  assert.strictEqual(k.trocarImagem(p, 'fale mais do Senado'), null);
  const m = { text: 'hoje 8h', reply_to_message: { text: '🕗 horário para G261124-1\n\nResponda…' } };
  assert.deepStrictEqual(k.lerHorarioEscrito(m), { id: 'G261124-1', texto: 'hoje 8h' });
  assert.deepStrictEqual(k.lerComando('/fila'), { comando: 'fila', resto: '' });
});

t('Buffer: pacote com horário, título e legenda de cada rede; "Agendado no Buffer" registra as redes', () => {
  const p = Object.assign(pautaTeste(), { status: 'video_aprovado', video: {}, agendado: '2026-11-24T10:30:00.000Z' });
  const txt = k.textoBuffer(p, p.agendado);
  assert.ok(txt.includes('07:30') && txt.includes('TÍTULO DO YOUTUBE') && txt.includes(p.roteiro.titulo));
  const r1 = k.aplicarAcao(p, 'bf', '06h50', '2026-11-24T09:50:00.000Z');
  assert.deepStrictEqual(r1.registros.map(x => x.dados.rede), ['youtube', 'tiktok']);
  assert.ok(k.aplicarAcao(p, 'bf', '06h51').aviso.includes('já estava'));
});

t('Buffer automático: post agendado com marcação de IA; só rede com conta configurada', () => {
  const b = require('./buffer');
  const e = b.montarEntrada({ canalId: 'c1', servico: 'tiktok', texto: 'oi', titulo: 'T', videoUrl: 'https://w/midia/x.mp4', quando: '2026-11-24T10:30:00.000Z' });
  assert.strictEqual(e.mode, 'customScheduled');
  assert.deepStrictEqual(e.metadata, { tiktok: { isAiGenerated: true } });
  const yt = b.montarEntrada({ canalId: 'c2', servico: 'youtube', texto: 'oi', titulo: 'T', videoUrl: 'u', quando: null });
  assert.strictEqual(yt.metadata.youtube.categoryId, '25', 'o YouTube exige categoria (o Buffer recusa sem ela)');
  assert.strictEqual(String(cfg.youtube_categoria), '25');
  assert.deepStrictEqual(b.redesAutomaticas({ buffer_auto: { tiktok: '', youtube: ' canal ' } }), [{ servico: 'youtube', nome: 'canal' }]);
  // proteção: o automático só posta nas contas do Giro 60 (nunca nas do Jararaca, que já esteve na mesma chave)
  for (const x of b.redesAutomaticas(cfg)) assert.ok(!/jararaca|sabia/i.test(x.nome), 'buffer_auto aponta para conta de outro canal: ' + x.nome);
});

t('Meta: legenda do Instagram é a do giro; aviso claro quando o token não é "nunca expira"', () => {
  const meta = require('./meta');
  const leg = meta.legendaDaPauta(pautaTeste());
  assert.ok(leg.startsWith('Inflação desacelera') && leg.includes(r.AVISO_IA));
  assert.ok(meta.textoValidade({ valido: true, nunca: true }).includes('nunca expira'));
  assert.ok(meta.textoValidade({ valido: false, erro: 'Session has expired' }).includes('vencido'));
});

// ================================================================== produção, voz, visual, fotos
t('produção: roteiro vira frases (áudio) e segmentos (legendas) com zoom contínuo; fechamento fixo', () => {
  const frases = pr.montarFrases(pautaTeste().roteiro);
  assert.strictEqual(frases[0].tipo, 'gancho');
  assert.strictEqual(frases[frases.length - 1].tipo, 'fechamento');
  assert.strictEqual(frases[frases.length - 1].tela, r.FECHAMENTO_TELA);
  frases.forEach(f => { f.duracao = 2; });
  const segs = pr.calcularZoom(pr.montarSegmentos(frases));
  for (let i = 1; i < segs.length; i++) if (segs[i].cena === segs[i - 1].cena)
    assert.ok(Math.abs(segs[i].zoomInicio - segs[i - 1].zoomFim) < 0.001, 'zoom pula entre segmentos');
  const bl = pr.montarBlocos(pautaTeste().roteiro);
  assert.deepStrictEqual(bl.map(b => b.tipo + b.cena), ['gancho-1', 'cena0', 'cena1', 'cena2', 'fechamento-2']);
});

t('produção: fila pega aprovados sem vídeo e pedidos de refazer, na ordem do pedido; giro vencido fica de fora', () => {
  const agora = '2026-11-24T09:30:00Z';
  const ap = Object.assign(pautaTeste(), { id: 'G261124-1', status: 'aprovada', aprovada_em: '2026-11-24T09:00:00Z' });
  const ok = Object.assign(pautaTeste(), { id: 'G261124-2', status: 'com_video', video: { produzido_em: '2026-11-24T08:00:00Z' } });
  const refazer = Object.assign(pautaTeste(), { id: 'G261124-3', status: 'com_video', video: { produzido_em: '2026-11-24T08:00:00Z' }, producao_pedida: '2026-11-24T08:50:00Z' });
  const velho = Object.assign(pautaTeste(), { id: 'G261123-1', status: 'aprovada', aprovada_em: '2026-11-23T09:00:00Z', vence_em: '2026-11-23T17:00:00Z' });
  assert.deepStrictEqual(pr.filaDeProducao([ok, ap, refazer, velho], agora).map(p => p.id), ['G261124-3', 'G261124-1']);
});

t('voz: separa frases, corta a legenda em lugar natural e reparte a duração', () => {
  assert.deepStrictEqual(vz.frases('Primeira frase. Segunda frase! Terceira?'), ['Primeira frase.', 'Segunda frase!', 'Terceira?']);
  const pedacos = vz.dividirLegenda('O Senado aprovou a reforma do setor elétrico por cinquenta e dois votos a dezoito nesta terça.');
  for (const p2 of pedacos.slice(0, -1)) {
    const ultima = p2.split(' ').pop().toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
    assert.ok(!['de', 'da', 'do', 'que', 'em', 'por', 'com', 'a', 'o', 'e'].includes(ultima), 'legenda termina em "' + ultima + '"');
  }
  const d = vz.repartirDuracao(['abc', 'defghij', 'kl'], 5);
  assert.strictEqual(Math.round(d.reduce((a, b) => a + b, 0) * 1000) / 1000, 5);
  const sil = vz.lerSilencios('silence_start: 2.1\nsilence_end: 2.5\nsilence_start: 9.8\nsilence_end: 10.2\n');
  assert.deepStrictEqual(vz.escolherCortes(sil, 12, [20, 60, 20]), [2.3, 10]);
});

t('visual: tela mostra manchete, editoria, progresso, foto com crédito; texto perigoso é neutralizado', () => {
  const h = v.htmlTela('cena', { tela: 'Inflação de *outubro*: 0,4%', legenda: 'segundo o IBGE', imagem: '/tmp/f.jpg', credito: 'Pexels / Ana',
    editoria: 'economia', indice: 2, total: 5, rotulo: 'ter., 24/11 · manhã' });
  assert.ok(h.includes('<b class="am">outubro</b>') && h.includes('<b class="am">0,4%</b>'));
  // 12/12/2026 (item 4): na tela só o aviso curto; autor e licença vão na legenda das redes
  assert.ok(h.includes('Imagem ilustrativa') && !h.includes('Pexels / Ana') && h.includes('economia') && h.includes(v.corEditoria('economia')));
  assert.strictEqual((h.match(/<i class="agora">/g) || []).length, 1);
  assert.strictEqual((h.match(/<i class="feito">/g) || []).length, 1);
  const sem = v.htmlTela('cena', { tela: 'x', editoria: 'mundo', indice: 3, total: 5 });
  assert.ok(sem.includes('class="semfoto"'));
  const ataque = v.htmlTela('cena', { tela: '<script>alert(1)</script>', indice: 1, total: 3 });
  assert.ok(!ataque.includes('<script>alert') && ataque.includes('&lt;script&gt;'));
  assert.ok(v.htmlTela('fechamento', { rotulo: 'às 07h30 e 18h30' }).includes('07h30'));
  assert.strictEqual(v.corEditoria('Política'), v.corEditoria('politica'));
});

t('fotos: retrato posado e comida fora de contexto são recusados; a foto precisa ser do assunto', () => {
  assert.ok(ft.fotoServe('empty senate chamber seats', 'senate chamber empty seats'));
  assert.ok(!ft.fotoServe('young woman portrait smiling', 'hospital corridor'));
  assert.ok(!ft.fotoServe('pancakes with honey', 'stack of coins'));
  assert.ok(!ft.fotoServe('beach sunset', 'hospital corridor'));
  assert.ok(ft.fotoServe('Soccer stadium lights at night', 'soccer stadium night'));
  // 02/12: adjetivo/nacionalidade sai das buscas mais largas (quase nenhuma foto tem a etiqueta "brazilian")
  assert.deepStrictEqual(ft.termosDeBusca('brazilian real banknotes'), ['brazilian real banknotes', 'real banknotes', 'real']);
  assert.deepStrictEqual(ft.termosDeBusca('brazilian ministry of finance building brasilia'),
    ['brazilian ministry of finance building brasilia', 'ministry finance', 'ministry']);
  assert.ok(ft.fotoServe('government ministry building', 'brazilian ministry of finance building brasilia'), 'o substantivo principal basta');
  assert.ok(!ft.fotoServe('brazilian flag beach', 'brazilian ministry of finance building'), 'só o adjetivo não basta');
  assert.strictEqual(ft.reservaDaEditoria('Economia'), 'money coins');
  assert.strictEqual(ft.reservaDaEditoria('saúde e ciência'), 'hospital');
  assert.strictEqual(ft.reservaDaEditoria('qualquer'), 'newspaper');
  // vídeo de fundo: o arquivo mais perto de 1080 de altura, sem passar de 25 MB
  assert.strictEqual(ft.escolherArquivoDeVideo([{ url: 'a', altura: 360 }, { url: 'b', altura: 2160, bytes: 90e6 }, { url: 'c', altura: 1080, bytes: 12e6 },
    { url: 'd', altura: 720 }]).url, 'c');
  assert.strictEqual(ft.escolherArquivoDeVideo([{ url: 'a', altura: 360 }]), null);
  const comVideo = v.htmlAnimado({ tipo: 'cena', duracao: 3, legendas: [], fotos: [{ arquivo: '/tmp/a.mp4', credito: 'Pixabay', video: true, inicio: 0, fim: 3 }],
    dados: { tela: 'x', indice: 1, total: 1 } });
  assert.ok(comVideo.includes('<video class="fx"') && comVideo.includes('muted') && comVideo.includes('Vídeo ilustrativo'));
  // 25/11: a busca curta usa o ASSUNTO (as 1ªs palavras), não o cenário; e a foto tem de casar com o assunto
  assert.deepStrictEqual(ft.termosDeBusca('satellite in space orbit'), ['satellite in space orbit', 'satellite']);
  assert.ok(!ft.fotoServe('full moon night sky space', 'satellite in space orbit'), 'a Lua não serve para notícia de satélite');
  assert.ok(ft.fotoServe('satellite orbiting the earth', 'satellite in space orbit'));
});

// ================================================================== métricas (25/11)
const mt = require('./metricas');
t('métricas: nomes de cada rede viram os mesmos campos; tempo do Instagram em segundos', () => {
  assert.deepStrictEqual(mt.normalizar({ views: 120, reach: 90, likes: 7, comments: 2, shares: 3, saved: 1, ig_reels_avg_watch_time: 18400 }),
    { visualizacoes: 120, alcance: 90, curtidas: 7, comentarios: 2, compartilhamentos: 3, salvamentos: 1, tempo_medio_s: 18.4 });
  assert.deepStrictEqual(mt.normalizar({ blue_reels_play_count: 50, post_impressions_unique: 40 }), { visualizacoes: 50, alcance: 40 });
  assert.deepStrictEqual(mt.lerInsights({ data: [{ name: 'views', values: [{ value: 9 }] }, { name: 'reach', total_value: { value: 4 } }] }), { views: 9, reach: 4 });
  assert.deepStrictEqual(mt.lerMetricasBuffer([{ name: 'views', value: 30 }, { type: 'likes', value: 2 }]), { views: 30, likes: 2 });
  // nomes reais devolvidos pelo Buffer em 25/11/2026
  assert.deepStrictEqual(mt.normalizar({ Reactions: 4, Comments: 1, 'Video Views': 210, Shares: 2, Reach: 150, 'Avg. Watch Time (sec)': 21.37 }),
    { visualizacoes: 210, alcance: 150, curtidas: 4, comentarios: 1, compartilhamentos: 2, tempo_medio_s: 21.4 });
});

t('métricas: acha os posts de cada rede (Meta e Buffer) e para de medir depois de 14 dias', () => {
  const p = Object.assign(pautaTeste(), { status: 'video_aprovado', video: { duracao: 50 },
    redes: { instagram: { id: 'ig1', quando: '2026-11-25T13:00:00Z' }, facebook: { id: 'fb1', quando: '2026-11-25T12:00:00Z' } },
    buffer_auto: { tiktok: { id: 'tt1', quando: null, criado_em: '2026-11-25T13:00:00Z' } } });
  const ps = mt.postsPublicados([p], Date.parse('2026-11-26T00:00:00Z'));
  assert.deepStrictEqual(ps.map(x => x.rede + ':' + x.post).sort(), ['facebook:fb1', 'instagram:ig1', 'tiktok:tt1']);
  assert.strictEqual(ps[0].duracao, 50);
  assert.strictEqual(mt.postsPublicados([p], Date.parse('2026-12-20T00:00:00Z')).length, 0);
});

t('métricas: relatório soma as redes por giro, compara edições e mostra retenção em %', () => {
  const l = (id, rede, edicao, views, tempo) => ({ data: '2026-11-25T22:17:00Z', id, rede, edicao, editoria: 'economia', titulo: 'T ' + id, duracao: 50,
    numeros: { visualizacoes: views, curtidas: 1, tempo_medio_s: tempo } });
  const txt = mt.relatorio([l('G1', 'instagram', 'manhã', 100, 25), l('G1', 'tiktok', 'manhã', 300), l('G2', 'instagram', 'noite', 50, 10),
    Object.assign(l('G1', 'instagram', 'manhã', 1), { data: '2026-11-24T22:17:00Z' })], new Date('2026-11-25T23:00:00Z'));
  assert.ok(txt.includes('450 visualizações no total'), txt);
  assert.ok(txt.includes('Instagram: 75 views · assistem 35% do vídeo'), txt);
  assert.ok(txt.includes('manhã 400 (1) · noite 50 (1)'), txt);
  assert.ok(txt.indexOf('G1') < txt.indexOf('G2'));
  assert.ok(mt.relatorio([]).includes('ainda não há números'));
});

// ================================================================== seguidores (04/12)
const sg = require('./seguidores');
t('métricas: Facebook ganha curtidas, comentários e compartilhamentos (05/12)', () => {
  const r = mt.facebookSociais({ data: [{ name: 'post_video_likes_by_reaction_type', values: [{ value: { REACTION_LIKE: 3, REACTION_LOVE: 1 } }] },
    { name: 'post_video_social_actions', values: [{ value: { SHARE: 2, COMMENT: 5 } }] }] });
  assert.deepStrictEqual(r, { likes: 4, comments: 5, shares: 2 });
  assert.deepStrictEqual(mt.normalizar(r), { curtidas: 4, comentarios: 5, compartilhamentos: 2 }, 'a central entende os nomes');
  assert.deepStrictEqual(mt.facebookSociais({ data: [{ name: 'post_video_social_actions', values: [{ value: {} }] }] }), { comments: 0, shares: 0 });
  assert.deepStrictEqual(mt.facebookSociais({ data: [] }), {}, 'sem as métricas, não inventa zero');
});

t('YouTube direto (05/12): acha o vídeo pelo horário e traduz os números', () => {
  const y = require('./youtube');
  const videos = [{ id: 'v1', publicado: '2026-12-04T15:31:10Z' }, { id: 'v2', publicado: '2026-12-04T22:00:05Z' }];
  assert.strictEqual(y.escolherVideo(videos, '2026-12-04T15:30:00.000Z').id, 'v1');
  assert.strictEqual(y.escolherVideo(videos, '2026-12-04T21:00:00.000Z').id, 'v2');
  assert.strictEqual(y.escolherVideo(videos, '2026-12-05T09:00:00.000Z'), null, 'longe demais: não chuta');
  assert.strictEqual(y.escolherVideo(videos, null), null);
  assert.deepStrictEqual(y.numerosYoutube({ viewCount: '73', likeCount: '2', commentCount: '0', favoriteCount: '0' }),
    { visualizacoes: 73, curtidas: 2, comentarios: 0 });
  assert.deepStrictEqual(y.numerosYoutube({ viewCount: '5' }), { visualizacoes: 5 }, 'curtidas escondidas: não inventa zero');
  assert.strictEqual(typeof sg.idCanalYoutube, 'function');
});

t('seguidores: dia de Brasília, não grava duas vezes no mesmo dia, só aceita número de verdade', () => {
  assert.strictEqual(sg.diaBR(new Date('2026-12-05T01:17:00Z')), '2026-12-04', '22h17 de Brasília ainda é o dia 04');
  const linhas = [{ dia: '2026-12-04', rede: 'instagram', n: 10 }, { dia: '2026-12-03', rede: 'facebook', n: 5 }, { dia: '2026-12-04', rede: 'youtube', erro: 'x' }];
  assert.deepStrictEqual([...sg.jaGravadas(linhas, '2026-12-04')], ['instagram']);
  assert.deepStrictEqual([sg.numero(12), sg.numero('340'), sg.numero(0), sg.numero(null), sg.numero('abc'), sg.numero(-1), sg.numero(undefined)],
    [12, 340, 0, null, null, null, null]);
});
t('seguidores: acha o canal do YouTube no Buffer pelo nome do config.yml', () => {
  const canais = [{ service: 'tiktok', name: 'canal', serviceId: 't1' }, { service: 'youtube', name: 'Outro', serviceId: 'UCa' }, { service: 'youtube', name: 'Meu canal', serviceId: 'UCb' }];
  assert.strictEqual(sg.canalYoutube(canais, 'Meu canal'), 'UCb');
  assert.strictEqual(sg.canalYoutube(canais, 'Não existe'), '', 'com 2 canais e nome errado, não chuta');
  assert.strictEqual(sg.canalYoutube([canais[1]], 'Nome velho'), 'UCa', 'com 1 canal só, usa ele');
});

// ================================================================== vídeo animado (28/11)
const an = require('./animacao');
t('animação: cada palavra ganha seu tempo dentro da legenda (soma exata, palavra longa dura mais)', () => {
  const ws = an.palavrasComTempo('Covid volta a subir.', 1, 2);
  assert.deepStrictEqual(ws.map(w => w.p), ['Covid', 'volta', 'a', 'subir.']);
  assert.strictEqual(ws[0].inicio, 1);
  assert.strictEqual(ws[ws.length - 1].fim, 3);
  for (let i = 1; i < ws.length; i++) assert.strictEqual(ws[i].inicio, ws[i - 1].fim, 'sem buraco entre palavras');
  assert.ok(ws[3].fim - ws[3].inicio > ws[2].fim - ws[2].inicio, '"subir." (com ponto) dura mais que "a"');
  assert.deepStrictEqual(an.palavrasComTempo('', 0, 1), []);
});

t('animação: segmentos viram cenas com tempo local, legendas e janelas de foto', () => {
  const segs = [{ tipo: 'gancho', cena: -1, legenda: 'Abre.', duracao: 2 },
    { tipo: 'cena', cena: 0, legenda: 'um dois', duracao: 3, foto: 0 }, { tipo: 'cena', cena: 0, legenda: 'três quatro', duracao: 3, foto: 1 },
    { tipo: 'cena', cena: 0, legenda: 'cinco', duracao: 2, foto: 1 }, { tipo: 'fechamento', cena: -2, legenda: 'Fim.', duracao: 2 }];
  const fotoDe = s => s.tipo === 'fechamento' ? null : { arquivo: s.tipo === 'gancho' ? 'a.jpg' : ['a.jpg', 'b.jpg'][s.foto], credito: 'X' };
  const cenas = an.linhaDoTempo(segs, fotoDe, s => ({ tela: s.tipo }));
  assert.deepStrictEqual(cenas.map(cn => cn.tipo + ':' + cn.duracao + '@' + cn.inicioGlobal), ['gancho:2@0', 'cena:8@2', 'fechamento:2@10']);
  assert.deepStrictEqual(cenas[1].legendas.map(l => [l.inicio, l.fim]), [[0, 3], [3, 6], [6, 8]], 'tempo local da cena');
  assert.deepStrictEqual(cenas[1].fotos.map(f => [f.arquivo, f.inicio, f.fim]), [['a.jpg', 0, 3], ['b.jpg', 3, 8]], 'fotos iguais seguidas se juntam');
  assert.deepStrictEqual(cenas[2].fotos, []);
  // quadros: somados dão o vídeo inteiro, sem escorregar do áudio
  const q = an.quadrosDasCenas(cenas, 24);
  assert.strictEqual(q.reduce((s, x) => s + x.quantos, 0), 12 * 24);
  assert.strictEqual(q[1].primeiro, 48);
});

t('animação: a página da cena tem a manchete palavra por palavra, os dados da legenda e texto sempre neutralizado', () => {
  assert.deepStrictEqual(v.palavrasDaManchete('Inflação sobe *0,22%* no Giro 60').map(w => w.p + (w.am ? '*' : '')), ['Inflação', 'sobe', '0,22%*', 'no', 'Giro', '60']);
  const cena = { tipo: 'cena', duracao: 4, legendas: [{ inicio: 0, fim: 4, palavras: an.palavrasComTempo('O <b>dólar</b> cai', 0, 4) }],
    fotos: [{ arquivo: '/tmp/a.jpg', credito: 'Pexels', inicio: 0, fim: 4 }],
    dados: { tela: '<script>x</script>', editoria: 'economia', destaque: '5%', fonte: 'g1 · Folha', indice: 2, total: 3 } };
  const h = v.htmlAnimado(cena);
  assert.ok(h.includes('window.setT') && h.includes('class="fx"') && h.includes('<i class="agora"><b></b></i>'));
  assert.ok(!h.includes('<script>x</script>') && h.includes('&lt;script&gt;'), 'manchete é texto, nunca HTML');
  assert.ok(!/"O <b>/.test(h) && h.includes('\\u003cb>'), 'legenda vai como dado, sem virar HTML no meio do roteiro');
  assert.ok(v.htmlAnimado({ tipo: 'fechamento', duracao: 2, legendas: [], fotos: [], dados: { rotulo: 'às 07h30' } }).includes('07h30'));
  assert.strictEqual(cfg.animacao, true);
});

// 02/12/2026: o vídeo de fundo usou $('video.fx').map — mas $ pega UM elemento (lista é $$). A página de TODA cena
// quebrava, nunca ficava pronta, e o giro G261202-1 falhou 4 vezes. Lista (.map, .forEach, .indexOf…) só com $$.
t('animação: na página, $ (um elemento) nunca é usado como lista', () => {
  const h = v.htmlAnimado({ tipo: 'cena', duracao: 3, legendas: [], fotos: [{ arquivo: '/tmp/a.mp4', credito: 'Pixabay', video: true, inicio: 0, fim: 3 }],
    dados: { tela: 'x', indice: 1, total: 1 } });
  const errados = h.match(/(?<!\$)\$\('[^']*'\)\.(map|forEach|indexOf|filter|some|every|length)\b/g);
  assert.strictEqual(errados, null, 'use $$ para lista: ' + (errados || []).join(', '));
});

t('imagem de IA: descrição da cena + foco de cada termo; estilo proíbe rosto reconhecível e texto; tela diz "gerada por IA"', () => {
  const im = require('./imagens');
  const cena = { imagem_ia: 'a supermarket aisle with price tags', imagens: ['supermarket prices', 'shopping cart'] };
  assert.strictEqual(im.promptDaImagem(cena, 0), 'a supermarket aisle with price tags');
  assert.ok(im.promptDaImagem(cena, 1).includes('focus on: shopping cart'));
  assert.strictEqual(im.promptDaImagem({ imagens: ['gas station'] }, 0), 'gas station', 'sem descrição, usa o termo de busca');
  assert.ok(/no recognizable faces/.test(im.ESTILO) && /No text/.test(im.ESTILO));
  const h = v.htmlAnimado({ tipo: 'cena', duracao: 3, legendas: [], fotos: [{ arquivo: '/tmp/a.jpg', credito: '', ia: true, inicio: 0, fim: 3 }],
    dados: { tela: 'x', indice: 1, total: 1 } });
  assert.ok(h.includes('"rotulo":"Imagem gerada por IA"') && h.includes('>Imagem gerada por IA<'), 'a página sabe que a imagem é de IA e mostra o aviso');
  assert.ok(h.includes('class="sombra cima"'), 'tela cheia: imagem no fundo com escurecimento');
  assert.strictEqual(cfg.imagens, 'ia');
  const k = pa.arrumarRoteiro({ cenas: [{ noticia: 1, imagens: ['a'], imagem_ia: '' }] }, pautaTeste().noticias, r.serieDaEdicao('manhã'));
  assert.strictEqual(k.cenas[0].imagem_ia, 'a', 'sem descrição de IA, cai no termo de busca');
});

t('trilhas: catálogo só com músicas próprias que existem na pasta; sorteio não repete a última', () => {
  const tr = require('./trilhas');
  const cat = tr.lerCatalogo();
  assert.ok(cat.length >= 2);
  for (const x of cat) assert.ok(fs.existsSync(path.join(tr.PASTA, x.arquivo)) && /própria/.test(x.licenca), x.arquivo);
  for (let i = 0; i < 20; i++) assert.notStrictEqual(tr.sortearTrilha(cat, [cat[0].arquivo]).arquivo, cat[0].arquivo);
  assert.strictEqual(tr.sortearTrilha([], []), null);
});

t('resumo diário: mostra os giros do dia e avisa aprovado sem vídeo', () => {
  const noAr = Object.assign(pautaTeste(), { id: 'G261124-1', status: 'video_aprovado', redes: { instagram: {} } });
  const travada = Object.assign(pautaTeste(), { id: 'G261124-2', status: 'aprovada', aprovada_em: '2026-11-24T19:00:00Z',
    criada_em: '2026-11-24T18:37:00Z', vence_em: '2026-11-25T03:37:00Z', edicao: { nome: 'noite', publicar_em: '2026-11-24T21:30:00Z' } });
  const txt = rt.resumo([noAr, travada], cfg, new Date('2026-11-25T00:37:00Z'));
  // 24/11/2026 foi terça: dia de checagem do viral, então são 3 vídeos no dia
  assert.ok(txt.includes('Giros de hoje: 2 de 3') && txt.includes('G261124-1 (manhã): 🚀 no ar'));
  assert.ok(txt.includes('sem vídeo: G261124-2'), txt);
});

t('menos avisos (07/12): sem "no ar", sem "uso da rodada", sem resumo; token da Meta só avisa se vencendo ou inválido', () => {
  const agora = new Date('2026-12-07T23:00:00Z');
  assert.strictEqual(rt.avisarToken({ valido: false, erro: 'expirou' }, agora), true);
  assert.strictEqual(rt.avisarToken(null, agora), true);
  assert.strictEqual(rt.avisarToken({ valido: true, nunca: true }, agora), false);
  assert.strictEqual(rt.avisarToken({ valido: true, nunca: false, vence_em: '2026-12-15T00:00:00Z' }, agora), true);    // 7 dias
  assert.strictEqual(rt.avisarToken({ valido: true, nunca: false, vence_em: '2027-01-30T00:00:00Z' }, agora), false);   // 50 dias
  const fonteDe = a => fs.readFileSync(path.join(__dirname, a), 'utf8');
  assert.ok(!/telegram\('🚀/.test(fonteDe('cliques.js')), 'publicação certa não manda mensagem');
  assert.ok(!/telegram\('📊 Uso desta rodada/.test(fonteDe('pautas.js')));
  assert.ok(!/c\.telegram\(texto\)/.test(fonteDe('rotina.js')), 'o resumo diário não é mais mandado');
  const yaml = require('js-yaml');
  const wfm = yaml.load(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'metricas.yml'), 'utf8'));
  assert.deepStrictEqual(wfm.on.schedule.map(x => x.cron), ['17 1 * * *'], 'só a coleta diária fica na agenda');
  assert.strictEqual(wfm.on.workflow_dispatch.inputs.tarefa.default, 'coletar');
  assert.ok(!/relatorio/.test(wfm.jobs.metricas.steps.find(p => p.env && p.env.TAREFA).env.TAREFA), 'a agenda nunca manda o relatório');
});

t('agente revisor: aprova pauta limpa, corrige com alerta e, sem conserto, decide sozinho (na dúvida, fica de fora)', () => {
  const rv = require('./revisor');
  const sozinho = Object.assign({}, cfg, { revisor: 'sozinho', revisor_tentativas: 2 });
  const antes = new Date('2026-11-24T09:00:00Z');
  assert.strictEqual(rv.modo({}), 'desligado', 'sem a linha no config, fica desligado');
  assert.strictEqual(rv.modo({ revisor: 'qualquer' }), 'desligado');
  assert.strictEqual(rv.modo(cfg), cfg.revisor);
  const limpa = Object.assign(pautaTeste(), { alertas: [], revisor: { problemas: [] } });
  assert.strictEqual(rv.decidirPauta(limpa, 0, sozinho, antes).acao, 'aprovar');
  const comAlerta = Object.assign(pautaTeste(), { alertas: ['palavra proibida: "absurdo"'], revisor: { problemas: ['revisor: título enganoso'] } });
  const d = rv.decidirPauta(comAlerta, 0, sozinho, antes);
  assert.strictEqual(d.acao, 'ajustar');
  assert.ok(d.instrucao.includes('absurdo') && d.instrucao.includes('título enganoso'), 'a correção leva todos os problemas');
  assert.strictEqual(rv.decidirPauta(comAlerta, 0, Object.assign({}, sozinho, { revisor: 'sombra' }), antes).acao, 'chamar', 'em sombra quem decide é o Igor');
  // esgotou as correções: título com problema de conteúdo → o código troca por texto seguro
  const ts = rv.decidirPauta(comAlerta, 2, sozinho, antes);
  assert.strictEqual(ts.acao, 'texto_seguro');
  assert.deepStrictEqual(ts.campos, ['titulo']);
  const p1 = pautaTeste(); p1.roteiro.titulo = 'Título que promete demais'; rv.aplicarTextoSeguro(p1, ['titulo', 'pergunta', 'descricao']);
  assert.ok(!/promete/.test(p1.roteiro.titulo) && p1.roteiro.pergunta.endsWith('?') && p1.roteiro.descricao.includes('Inflação'));
  assert.deepStrictEqual(p1.texto_seguro, ['titulo', 'pergunta', 'descricao']);
  // palavra proibida achada na fala da cena 2 → corta a notícia daquela cena
  const pp = pautaTeste(); pp.roteiro.cenas[1].fala = 'Um projeto absurdo passou no Senado.';
  Object.assign(pp, { alertas: ['palavra proibida: "absurdo"'], revisor: { problemas: [] } });
  const corte = rv.decidirPauta(pp, 2, sozinho, antes);
  assert.strictEqual(corte.acao, 'cortar');
  assert.deepStrictEqual(corte.noticias, [pp.roteiro.cenas[1].noticia]);
  // já cortou 2 vezes e não sabe onde está o problema → descarta e busca outro; na 3ª tentativa da edição, sai com o que tem
  const sem = Object.assign(pautaTeste(), { alertas: ['opinião/adjetivo: trecho que toma lado'], revisor: { problemas: [] }, cortes: 2 });
  assert.strictEqual(rv.decidirPauta(sem, 2, sozinho, antes).acao, 'descartar');
  assert.strictEqual(rv.decidirPauta(Object.assign(sem, { descartes_edicao: 2 }), 2, sozinho, antes).acao, 'aprovar');
  // problema só de forma não segura o giro
  const forma = Object.assign(pautaTeste(), { alertas: ['abertura longa (12 palavras; o ideal é até 9)'], revisor: { problemas: [] } });
  const df = rv.decidirPauta(forma, 2, sozinho, antes);
  assert.strictEqual(df.acao, 'aprovar');
  assert.ok(/forma/.test(df.avisos[0]));
  // a IA da revisão não respondeu: valem as travas do código
  const semRevisao = Object.assign(pautaTeste(), { alertas: ['revisão automática não rodou (503): confira'] });
  assert.strictEqual(rv.decidirPauta(semRevisao, 0, sozinho, antes).acao, 'aprovar', 'sem IA, decidem as travas do código');
  assert.strictEqual(rv.decidirSemRevisor(Object.assign(pautaTeste(), { alertas: [] }), sozinho).acao, 'aprovar');
  assert.strictEqual(rv.decidirSemRevisor(Object.assign(pautaTeste(), { alertas: ['palavra proibida: "absurdo"'] }), sozinho).acao, 'descartar');
  assert.strictEqual(rv.decidirPauta(limpa, 0, sozinho, new Date('2026-11-25T00:00:00Z')).acao, 'descartar', 'giro vencido não sai');
  assert.ok(/aprovou/.test(rv.textoDecisao({ acao: 'aprovar', motivos: [] }, 'sozinho')));
  assert.ok(/sombra/.test(rv.textoDecisao({ acao: 'aprovar', motivos: [] }, 'sombra')));
});

t('agente revisor: vídeo limpo aprova; com problema refaz; quebrado não vai ao ar', () => {
  const rv = require('./revisor');
  const sozinho = Object.assign({}, cfg, { revisor: 'sozinho' });
  const antes = new Date('2026-11-24T09:00:00Z');
  const ok = { checagem: { problemas: [], duracao: 50 } };
  const ruim = { checagem: { problemas: ['vídeo sem áudio'], duracao: 50 } };
  assert.strictEqual(rv.decidirVideo(pautaTeste(), ok, sozinho, antes).acao, 'aprovar');
  assert.strictEqual(rv.decidirVideo(pautaTeste(), ruim, sozinho, antes).acao, 'refazer');
  assert.strictEqual(rv.decidirVideo(Object.assign(pautaTeste(), { revisor_video: { refeitos: 1 } }), ruim, sozinho, antes).acao, 'falhou', 'sem som não vai ao ar');
  const longo = { checagem: { problemas: ['longo demais: 82.0 s'], duracao: 82 } };
  assert.strictEqual(rv.decidirVideo(Object.assign(pautaTeste(), { revisor_video: { refeitos: 1 } }), longo, sozinho, antes).acao, 'aprovar', 'defeito que refazer não conserta: sai');
  assert.strictEqual(rv.decidirVideo(pautaTeste(), { checagem: { problemas: [] }, falhaAnimacao: 'x' }, sozinho, antes).acao, 'refazer');
  assert.strictEqual(rv.decidirVideo(pautaTeste(), ok, sozinho, new Date('2026-11-25T00:00:00Z')).acao, 'descartar', 'vencido não sai');
});

t('agente revisor assiste o vídeo: imagem ruim → troca; ainda ruim → fica de fora; sem conseguir assistir → aprova com aviso', () => {
  const rv = require('./revisor');
  const sozinho = Object.assign({}, cfg, { revisor: 'sozinho', cartoes: {} });
  const antes = new Date('2026-11-24T09:00:00Z');
  const ok = { checagem: { problemas: [], duracao: 50 } };
  assert.strictEqual(rv.decidirVideo(pautaTeste(), ok, sozinho, antes, { problemas: [], trocas: [] }).acao, 'aprovar');
  const viu = { problemas: ['no vídeo: 14s, foto da Lua numa notícia de satélite'], trocas: [{ cena: 2, termos: 'satellite in orbit' }] };
  const d = rv.decidirVideo(pautaTeste(), ok, sozinho, antes, viu);
  assert.strictEqual(d.acao, 'refazer');
  assert.deepStrictEqual(d.trocas, [{ cena: 2, termos: 'satellite in orbit' }]);
  const d2 = rv.decidirVideo(Object.assign(pautaTeste(), { revisor_video: { refeitos: 1 } }), ok, sozinho, antes, viu);
  assert.strictEqual(d2.acao, 'refazer', 'imagem ainda ruim: refaz sem ela');
  assert.deepStrictEqual(d2.semImagem, [2]);
  const semImg = pautaTeste(); semImg.roteiro.cenas[1].sem_imagem = true; semImg.revisor_video = { refeitos: 2 };
  assert.strictEqual(rv.decidirVideo(semImg, ok, sozinho, antes, viu).acao, 'aprovar', 'depois de tirar a imagem, sai');
  const cego = { problemas: [], trocas: [], avisos: ['o revisor não conseguiu assistir o vídeo (429)'] };
  const dc = rv.decidirVideo(pautaTeste(), ok, sozinho, antes, cego);
  assert.strictEqual(dc.acao, 'aprovar', 'sem conseguir ver, vale a checagem técnica');
  assert.ok(/assistir/.test(dc.avisos[0]));
  // faixas de tempo de cada notícia (para o Groq olhar os quadros certos)
  const fx = rv.faixasDasCenas([{ tipo: 'gancho', cena: -1, duracao: 3 }, { tipo: 'cena', cena: 0, duracao: 5 }, { tipo: 'cena', cena: 0, duracao: 4 }, { tipo: 'cena', cena: 1, duracao: 6 }]);
  assert.deepStrictEqual(fx.get(0), { ini: 3, fim: 12 });
  assert.deepStrictEqual(fx.get(1), { ini: 12, fim: 18 });
  // a troca usa o mesmo caminho do "cena 2: termos" do Igor
  const p = pautaTeste();
  assert.ok(/trocada/.test(k.trocarImagem(p, 'cena 2: satellite in orbit')));
  // 28/12/2026: a imagem que estava na cena entra na lista de erros; e cena sem imagem vira cartão, não foto genérica
  p.video = { imagens: [[], [{ id: 'openverse:9' }, { id: 'ia:x.jpg' }]] };
  k.trocarImagem(p, 'cena 2: satellite in orbit'); assert.deepStrictEqual(p.imagens_recusadas, ['openverse:9']);
  assert.strictEqual(require('./visual').cartaoReserva({ tela: 'x' }).icone, 'noticia');
  assert.ok(!/reservaDaEditoria/.test(fs.readFileSync(path.join(__dirname, 'producao.js'), 'utf8')), 'foto genérica sem conferência não volta');
  assert.deepStrictEqual(p.roteiro.cenas[1].imagens, ['satellite in orbit']);
  // linha do tempo: em que segundo começa cada parte
  const lt = rv.linhaDoTempo([{ tipo: 'gancho', cena: -1, duracao: 3 }, { tipo: 'cena', cena: 0, duracao: 5 }, { tipo: 'cena', cena: 0, duracao: 4 },
    { tipo: 'cena', cena: 1, duracao: 10 }, { tipo: 'fechamento', cena: -2, duracao: 3 }], { cenas: [{ noticia: 1 }] });
  assert.deepStrictEqual(lt, ['ABERTURA (mesma imagem da NOTÍCIA 1): 0s a 3s', 'NOTÍCIA 1: 3s a 12s', 'NOTÍCIA 2: 12s a 22s', 'FECHAMENTO: 22s a 25s']);
});

t('revisor do vídeo: uma numeração só (posição no vídeo); "abertura errada" falso não tira a imagem certa (07/12)', () => {
  const rv = require('./revisor');
  // como no G261205-1: a 1ª notícia do vídeo é a nº 3 da lista da pauta
  const p = pautaTeste();
  p.roteiro.cenas = [p.roteiro.cenas[2], p.roteiro.cenas[0], p.roteiro.cenas[1]];
  const fatos = rv.fatosPorPosicao(p);
  assert.deepStrictEqual(fatos.map(n => n.n), [1, 2, 3]);
  assert.strictEqual(fatos[0].assunto, p.noticias.find(n => n.n === p.roteiro.cenas[0].noticia).assunto);
  assert.ok(p.noticias.every((n, i) => n.n === i + 1), 'a pauta não é alterada');
  // o que o revisor diz em posição ("notícia 2") vira "cena 2" e aponta a 2ª parte do vídeo
  assert.strictEqual(rv.comoCena('Aos 30s, a imagem da notícia 2 não combina'), 'Aos 30s, a imagem da cena 2 não combina');
  assert.deepStrictEqual(rv.localizar('no vídeo: a imagem da cena 2 não combina', p.roteiro).noticias, [p.roteiro.cenas[1].noticia]);
});

t('agente revisor: agenda no horário da edição; edição passada e ainda válido → publica agora', () => {
  const pronta = () => Object.assign(pautaTeste(), { status: 'video_aprovado', video: { duracao: 50 }, revisor_agendar: '2026-11-24T09:00:00Z' });
  // edição 10h30 UTC (7h30), agora 9h UTC: agenda para a edição
  assert.deepStrictEqual(k.planoDoRevisor(pronta(), cfg, [], new Date('2026-11-24T09:00:00Z')), { agendar: '2026-11-24T10:30:00.000Z' });
  // edição já passou, giro vale até 17h37 UTC: o próximo horário livre (18h30 = 21h30 UTC) passa da validade → publica agora
  assert.deepStrictEqual(k.planoDoRevisor(pronta(), cfg, [], new Date('2026-11-24T12:00:00Z')), { publicarAgora: true });
  assert.deepStrictEqual(k.planoDoRevisor(pronta(), cfg, [], new Date('2026-11-24T18:00:00Z')), { vencida: true });
  assert.strictEqual(k.planoDoRevisor(Object.assign(pronta(), { agendado: '2026-11-24T10:30:00Z' }), cfg, [], new Date('2026-11-24T09:00:00Z')), null, 'já agendado');
  assert.strictEqual(k.planoDoRevisor(Object.assign(pronta(), { revisor_agendar: undefined }), cfg, [], new Date('2026-11-24T09:00:00Z')), null, 'aprovado pelo Igor: ele agenda');
});

t('aprovação manual do vídeo com o editor automático ligado: agenda sozinho na edição (09/12, [motor])', () => {
  const p = Object.assign(pautaTeste(), { status: 'com_video', video: { duracao: 50 } });
  const res = k.aplicarAcao(p, 'va', '08:07', '2026-11-24T09:00:00Z', { cfg: Object.assign({}, cfg, { revisor: 'sozinho' }), ocupados: [] });
  assert.ok(res.salvar && p.revisor_agendar, 'marcado para o agendamento automático');
  assert.ok(res.mensagem.includes('sozinho no horário da edição'));
  assert.ok(k.planoDoRevisor(p, cfg, [], new Date('2026-11-24T09:00:00Z')), 'o agendamento automático pega a pauta');
  const q = Object.assign(pautaTeste(), { status: 'com_video', video: { duracao: 50 } });
  k.aplicarAcao(q, 'va', '08:07', '2026-11-24T09:00:00Z', { cfg: Object.assign({}, cfg, { revisor: 'desligado' }) });
  assert.ok(!q.revisor_agendar, 'editor desligado: continua pedindo o 2º clique');
  const r = Object.assign(pautaTeste(), { status: 'com_video', video: { duracao: 50 }, agendado: '2026-11-24T21:30:00Z' });
  k.aplicarAcao(r, 'va', '08:07', '2026-11-24T09:00:00Z', { cfg: Object.assign({}, cfg, { revisor: 'sozinho' }) });
  assert.ok(!r.revisor_agendar, 'já agendado à mão: não mexe');
});

t('reserva Groq: formato do Gemini vira JSON Schema; sem a chave, não entra', () => {
  const sv = require('./servicos');
  const js = sv.paraJsonSchema({ type: 'OBJECT', properties: { itens: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    id: { type: 'INTEGER' }, editoria: { type: 'STRING', enum: ['a', 'b'] } }, required: ['id'] } } }, required: ['itens'] });
  assert.deepStrictEqual(js, { type: 'object', properties: { itens: { type: 'array', items: { type: 'object',
    properties: { id: { type: 'integer' }, editoria: { type: 'string', enum: ['a', 'b'] } }, required: ['id'] } } }, required: ['itens'] });
  const guardada = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  assert.strictEqual(sv.groqPronto(cfg), false, 'sem o segredo, segue só com o Gemini');
  process.env.GROQ_API_KEY = 'x';
  assert.strictEqual(sv.groqPronto(cfg), !!cfg.groq_modelo);
  assert.strictEqual(sv.groqPronto(Object.assign({}, cfg, { groq_modelo: '' })), false, 'groq_modelo vazio desliga a reserva');
  if (guardada === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = guardada;
});

t('editor: acha onde está o problema e corta a notícia', () => {
  const rv = require('./revisor');
  const p = pautaTeste();
  const k = p.roteiro;
  assert.deepStrictEqual(rv.localizar('revisor: notícia 3: frase que toma lado', k).noticias, [3]);
  assert.deepStrictEqual(rv.localizar('cena 1: o número 9 da tela não aparece nas matérias', k).noticias, [k.cenas[0].noticia]);
  assert.deepStrictEqual(rv.localizar('revisor: título: isca enganosa', k).campos, ['titulo']);
  assert.deepStrictEqual(rv.localizar('notícia 99: não existe', k).noticias, []);
  const sobram = rv.cortarNoticias(p, [2], ['opinião']);
  assert.strictEqual(sobram, 2);
  assert.ok(!p.noticias.some(n => n.n === 2) && p.cortadas[0].n === 2 && p.cortes === 1);
});

// ================================================================== notícia sob encomenda (/pauta, 03/12/2026)
const enc = require('./encomenda');
t('encomenda: pedido limpo, ID sem repetir e prazo de validade do config', () => {
  assert.strictEqual(enc.limparPedido('  Copom   decide\n hoje  '), 'Copom decide hoje');
  assert.strictEqual(enc.limparPedido(''), '');
  assert.strictEqual(enc.limparPedido('x'.repeat(5000)).length, enc.LIMITE);
  const agora = new Date('2026-12-03T10:55:00Z');   // 7h55 em Brasília
  const p1 = enc.novoPedido('Copom decide hoje', 'telegram', agora, { pedido_validade_horas: 24 }, []);
  assert.strictEqual(p1.id, 'P261203-0755');
  assert.strictEqual(p1.status, 'pendente');
  assert.strictEqual(p1.vence_em, '2026-12-04T10:55:00.000Z');
  assert.strictEqual(enc.novoPedido('outro', 'github', agora, {}, [p1.id]).id, 'P261203-0755-2');
  assert.strictEqual(enc.novoPedido('outro', 'github', agora, {}, [p1.id, p1.id + '-2']).id, 'P261203-0755-3');
  assert.ok(cfg.pedido_validade_horas > 0, 'falta pedido_validade_horas no config.yml');
});

t('encomenda: só entra no giro pedido checado, que não estragou e que ainda não foi usado', () => {
  const agora = new Date('2026-12-03T18:00:00Z');
  const noticia = noticiaTeste(1, 'economia', 'Copom mantém juros', []);
  const ped = (id, extra) => Object.assign({ id, pedido: id, pedida_em: '2026-12-03T10:00:00Z', vence_em: '2026-12-04T10:00:00Z', status: 'checada', noticia }, extra);
  const pedidos = [
    ped('P1', { pedida_em: '2026-12-03T12:00:00Z' }),
    ped('P2'),                                                    // o mais antigo vem primeiro
    ped('P3', { vence_em: '2026-12-03T17:00:00Z' }),              // estragou
    ped('P4', { status: 'barrada', noticia: null }),              // não passou na checagem
    ped('P5', { status: 'pendente', noticia: null }),             // ainda não checado
    ped('P6'), ped('P7'), ped('P8'),
  ];
  const giros = [
    { status: 'agendada', noticias: [{ n: 1, pedido: 'P6' }], cortadas: [] },
    { status: 'aprovada', noticias: [], cortadas: [{ n: 2, pedido: 'P7' }] },   // cortada pelo editor também conta como usada
    { status: 'descartada', noticias: [{ n: 1, pedido: 'P8' }] },               // giro descartado: o pedido volta a valer
  ];
  assert.deepStrictEqual(enc.pedidosValidos(pedidos, giros, agora).map(p => p.id), ['P2', 'P8', 'P1']);
  assert.ok(enc.pedidoUsado('P6', giros) && enc.pedidoUsado('P7', giros) && !enc.pedidoUsado('P8', giros));
});

t('encomenda: notícia pedida entra primeiro no giro, é marcada e o código vê se o roteiro a deixou de fora', () => {
  const p = pautaTeste();
  const pedida = Object.assign(noticiaTeste(9, 'economia', 'Copom mantém juros em 10%', p.noticias[0].fontes), { pedido: 'P261203-0755' });
  const escolhidas = r.escolherNoticias([pedida].concat(p.noticias), 5);
  assert.strictEqual(escolhidas[0].pedido, 'P261203-0755');
  assert.strictEqual(escolhidas[0].n, 1);
  const roteiro = { cenas: [{ noticia: 2 }, { noticia: 3 }] };
  assert.deepStrictEqual(pa.pedidasFora(roteiro, escolhidas), [1]);
  roteiro.cenas.push({ noticia: 1 });
  assert.deepStrictEqual(pa.pedidasFora(roteiro, escolhidas), []);
  // no Telegram: a pedida aparece marcada; a cortada pelo editor vem com o motivo
  p.noticias[0].pedido = 'P261203-0755';
  p.cortadas = [{ n: 4, assunto: 'Outra pedida', pedido: 'P261203-0800', motivos: ['opinião'] }];
  const msg = pa.formatarPauta(p);
  assert.ok(msg.includes('📝 você pediu'));
  assert.ok(msg.includes('cortada pelo editor: Outra pedida — opinião'));
});

t('encomenda: mensagem do resultado (passou → próximo giro; não passou → motivo)', () => {
  const noticia = noticiaTeste(1, 'economia', 'Copom mantém juros', [fonte(1, 'g1.globo.com', 'Copom mantém juros', 'x'), fonte(2, 'folha.uol.com.br', 'Juros mantidos', 'y')]);
  const ok = enc.textoResultado({ id: 'P1', pedido: 'juros', status: 'checada', noticia, vence_em: '2026-12-04T10:00:00Z' },
    { nome: 'noite', publicar_em: '2026-12-03T21:30:00Z' }, true);
  assert.ok(/Passou na checagem/.test(ok) && /próximo giro \(edição da noite/.test(ok) && /parecido/.test(ok));
  const nao = enc.textoResultado({ id: 'P2', pedido: 'boato', status: 'barrada', motivo: 'só uma fonte', fato: 'X aconteceu' });
  assert.ok(/NÃO entra no giro/.test(nao) && nao.includes('Motivo: só uma fonte') && nao.includes('Fato testado: X aconteceu'));
});

t('encomenda: workflow válido, texto só por env, grupo próprio, testes antes; /pauta no /ajuda', () => {
  const yaml = require('js-yaml');
  const txt = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'encomenda.yml'), 'utf8');
  const wf = yaml.load(txt);
  assert.strictEqual(wf.on.workflow_dispatch.inputs.pauta.required, true);
  assert.strictEqual(wf.on.workflow_dispatch.inputs.origem.default, 'github');
  assert.strictEqual(wf.concurrency.group, 'giro-encomenda');
  const passos = wf.jobs.encomenda.steps;
  assert.ok(passos.every(p => !p.run || !/\$\{\{\s*(inputs|github\.event)/.test(p.run)), 'o texto do pedido não pode ir direto no comando');
  assert.ok(passos.findIndex(p => p.run === 'npm test') < passos.findIndex(p => p.run === 'node robo/encomenda.js'));
  assert.ok(passos.findIndex(p => p.id === 'salvar') < passos.findIndex(p => p.run === 'node robo/encomenda.js --avisar'));
  assert.ok(require('./cliques').lerComando('/pauta Copom decide').comando === 'pauta');
  assert.ok(fs.readFileSync(path.join(__dirname, 'cliques.js'), 'utf8').includes("'/pauta <notícia>"));
});

// ================================================================== imagens: bancos, licenças, acervo, cartões (07/12/2026)
t('licenças: só as que deixam uso comercial e modificação; crédito com autor e licença', () => {
  for (const ok of ['cc0', 'pdm', 'pd', 'Public domain', 'by', 'by-sa', 'cc-by-4.0', 'cc-by-sa-3.0', 'CC BY-SA 2.5', 'CC BY 3.0 BR', 'cc-by-sa-3.0-igo'])
    assert.ok(ft.licencaLivre(ok), ok + ' deveria valer');
  for (const nao of ['by-nc', 'by-nd', 'cc-by-nc-sa-4.0', 'CC BY-NC 2.0', 'GFDL', 'Attribution', '', 'copyrighted'])
    assert.ok(!ft.licencaLivre(nao), nao + ' não pode');
  assert.strictEqual(ft.nomeLicenca('by', '2.0'), 'CC BY 2.0');
  assert.strictEqual(ft.nomeLicenca('cc-by-sa-4.0'), 'CC BY-SA 4.0');
  assert.strictEqual(ft.nomeLicenca('pd'), 'domínio público');
  assert.strictEqual(ft.creditoComLicenca('<a href="x">NASA</a> Goddard', 'CC BY 2.0'), 'NASA Goddard / CC BY 2.0');
  assert.ok(ft.creditoComLicenca('Autores do estudo: Fulano de Tal, Beltrano da Silva, Ciclano Souza', 'CC BY 4.0').length < 60);
});

t('foto da matéria: Agência Brasil, Senado e Câmara com crédito da casa; Reuters e Divulgação ficam de fora', () => {
  const ab = ft.AGENCIAS[0], sen = ft.AGENCIAS[1], cam = ft.AGENCIAS[2];
  assert.strictEqual(ft.agenciaDe('https://agenciabrasil.ebc.com.br/economia/noticia/x'), ab);
  assert.strictEqual(ft.agenciaDe('https://www12.senado.leg.br/noticias/materias/x'), sen);
  assert.strictEqual(ft.agenciaDe('https://g1.globo.com/x'), null);
  const og = u => '<meta property="og:image" content="' + u + '" />';
  const f1 = ft.fotoDaMateria(og('https://imagens.ebc.com.br/a.jpg') + '<figcaption class="credito-foto abs">© Fernando Frazão/Agência Brasil</figcaption>', ab);
  assert.deepStrictEqual([f1.url, f1.credito], ['https://imagens.ebc.com.br/a.jpg', 'Foto: Fernando Frazão/Agência Brasil']);
  assert.strictEqual(ft.fotoDaMateria(og('https://imagens.ebc.com.br/b.jpg') + '<figcaption class="credito-foto">© REUTERS/Fulano/Agência Brasil</figcaption>', ab), null);
  assert.strictEqual(ft.fotoDaMateria(og('https://imagens.ebc.com.br/c.jpg') + '<figcaption class="credito-foto">© Anvisa/Divulgação</figcaption>', ab), null);
  assert.strictEqual(ft.fotoDaMateria(og('https://imagens.ebc.com.br/d.jpg'), ab), null, 'sem crédito, não reproduz');
  const f2 = ft.fotoDaMateria(og('https://www12.senado.leg.br/x/foto.jpg') + '<img credito="Saulo Cruz/Agência Senado">', sen);
  assert.strictEqual(f2.credito, 'Foto: Saulo Cruz/Agência Senado');
  // Câmara: o og:image é a imagem padrão; a foto está na figure da matéria (a versão grande, sem o "-768x473")
  const htmlCam = og('https://www.camara.leg.br/tema/imagem-padrao.jpg') + '<div class="materia__creditos">Da Agência Câmara - 07/12</div>' +
    '<figure class="materia__midia" data-midia="1"><img src="https://www.camara.leg.br/midias/image/2026/12/img1-768x473.jpg" alt="x">' +
    '<figcaption><span class="materia__creditos-imagem">Foto: Kayo Magalhães / Câmara dos Deputados</span></figcaption></figure>';
  const f3 = ft.fotoDaMateria(htmlCam, cam);
  assert.deepStrictEqual([f3.url, f3.miniatura], ['https://www.camara.leg.br/midias/image/2026/12/img1.jpg', 'https://www.camara.leg.br/midias/image/2026/12/img1-768x473.jpg']);
  assert.strictEqual(f3.credito, 'Foto: Kayo Magalhães / Câmara dos Deputados (Agência Câmara)', 'leva a assinatura que a Câmara pede');
});

t('imagens: ordem do config; notícia da cena; conta própria da Cloudflare; pausa quando a cota acaba', () => {
  assert.deepStrictEqual(pr.ordemImagens({}, 0), pr.ORDEM_PADRAO);
  assert.ok(pr.ORDEM_PADRAO.indexOf('pixabay') === pr.ORDEM_PADRAO.length - 2, 'Pixabay é o último banco antes da IA');
  assert.deepStrictEqual(pr.ordemImagens({ imagens: 'banco' }, 1), ['agencias', 'temas', 'openverse', 'wikimedia', 'pixabay'], 'sem IA e sem vídeo fora da 1ª parte');
  assert.deepStrictEqual(pr.ordemImagens({ ordem_imagens: ['ia', 'pixabay', 'video'], fundo_video: false }, 0), ['ia', 'pixabay']);
  assert.deepStrictEqual(cfg.ordem_imagens, pr.ORDEM_PADRAO, 'o config.yml segue a ordem pedida (Pixabay por último antes da IA)');
  assert.strictEqual(cfg.tentativas_imagem, 2);
  const p = pautaTeste();
  const ctx = pr.contextoDaCena(p, p.roteiro.cenas[1]);
  assert.ok(ctx.fontes.includes('https://agenciabrasil.ebc.com.br/materia-1') && ctx.fontes.includes('https://senado.leg.br/materia-2'));
  assert.strictEqual(ctx.noticia.fato, 'Senado aprova projeto da reforma do setor elétrico.');
  const im = require('./imagens');
  const nova = im.contaImagens({ CF_IMAGENS_ACCOUNT_ID: 'contaNova', CF_IMAGENS_TOKEN: 'tokNovo', CF_ACCOUNT_ID: 'velha', CF_API_TOKEN: 'tokVelho' });
  assert.deepStrictEqual([nova.conta, nova.token], ['contaNova', 'tokNovo']);
  assert.ok(im.temContaImagens({ CF_ACCOUNT_ID: 'a', CF_API_TOKEN: 'b' }) && !im.temContaImagens({ CF_IMAGENS_ACCOUNT_ID: 'a' }));
  const salvo = { a: process.env.CF_ACCOUNT_ID, b: process.env.CF_API_TOKEN };
  process.env.CF_ACCOUNT_ID = 'velha'; process.env.CF_API_TOKEN = 'tokVelho';
  try {
    const velha = im.contaImagens({ CF_IMAGENS_ACCOUNT_ID: 'contaNova' });   // só um dos dois segredos novos: fica na antiga
    assert.deepStrictEqual([velha.conta, velha.token], ['velha', 'tokVelho']);
  } finally {
    if (salvo.a === undefined) delete process.env.CF_ACCOUNT_ID; else process.env.CF_ACCOUNT_ID = salvo.a;
    if (salvo.b === undefined) delete process.env.CF_API_TOKEN; else process.env.CF_API_TOKEN = salvo.b;
  }
  assert.ok(im.ehFaltaDeCota(new Error('Cloudflare: HTTP 429 {"errors":[]} → acabou a cota')) && !im.ehFaltaDeCota(new Error('Cloudflare: HTTP 500')));
  const est = { esgotada_em: '2026-12-07T00:35:00Z' };
  assert.ok(im.pausaDaCota(est, Date.parse('2026-12-07T03:00:00Z'), 4));
  assert.strictEqual(im.pausaDaCota(est, Date.parse('2026-12-07T05:00:00Z'), 4), null);
  assert.strictEqual(im.pausaDaCota(null, Date.now(), 4), null);
  assert.strictEqual(require('./servicos').mimeDaImagem(Buffer.from('RIFF0000WEBPVP8 ')), 'image/webp');
  assert.strictEqual(require('./servicos').mimeDaImagem(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
});

t('teste do vídeo curto: alterna manhã e noite, para sozinho em 14 dias e compara os dois lados', () => {
  const cf = Object.assign({}, cfg, { teste_curto: { ativo: true, dias: 14 }, edicoes: [{ nome: 'manhã' }, { nome: 'noite' }] });
  const ed = (nome, dia, h) => ({ nome, publicar_em: '2027-01-' + dia + 'T' + h + ':30:00Z' }), curta = (...a) => r.edicaoCurta(cf, ...a);
  for (const d of ['04', '05', '06']) assert.notStrictEqual(curta(ed('manhã', d, '10'), []), curta(ed('noite', d, '21'), []), 'uma curta por dia');
  assert.notStrictEqual(curta(ed('manhã', '04', '10'), []), curta(ed('manhã', '05', '10'), []), 'troca de horário a cada dia');
  const primeira = [{ edicao: { curto: true, publicar_em: '2027-01-04T10:30:00Z' } }];
  assert.ok(!curta(ed('manhã', '18', '10'), primeira) && !curta(ed('noite', '18', '21'), primeira), 'acabou o prazo');
  assert.ok(!r.edicaoCurta(Object.assign({}, cf, { teste_curto: { ativo: false } }), ed('manhã', '04', '10'), []) && !curta(Object.assign(ed('manhã', '04', '10'), { formato: 'viral' }), []));
  const x = r.cfgDoFormato(cf, { edicao: { curto: true } });
  assert.deepStrictEqual([x.noticias_por_giro, x.noticias_minimo, x.duracao_max_seg], [1, 1, 32]);
  const li = (id, curto, v, s, giro = true) => ({ id, data: '2027-01-09', rede: 'instagram', giro, curto, duracao: curto ? 25 : 50, numeros: { visualizacoes: v, tempo_medio_s: s } });
  const txt = require('./metricas').placarDoTeste([li('G270103-1', false, 9999, 9), li('G270104-1', true, 100, 10), li('G270104-2', false, 60, 10), li('G270104-3', false, 5000, 9, false)]);
  assert.ok(/curto 100 views, assistem 40% \(1\) × completo 60 views, assistem 20% \(1\)/.test(txt) && /cedo/.test(txt), txt);
  assert.strictEqual(require('./metricas').placarDoTeste([li('G270103-1', false, 1, 1)]), '');
});

t('abertura: corte para a 2ª imagem; cartão com foto aprovada atrás', () => {
  const an = require('./animacao'), abre = d => [{ tipo: 'gancho', duracao: d, fotos: [{ arquivo: 'a.jpg', inicio: 0, fim: d }] }];
  assert.deepStrictEqual(an.cortarAbertura(abre(4), { arquivo: 'b.jpg' }, 1.5)[0].fotos.map(f => [f.arquivo, f.inicio, f.fim]), [['a.jpg', 0, 1.5], ['b.jpg', 1.5, 4]]);
  for (const [d, seg, em] of [[2, { arquivo: 'b.jpg' }, 1.5], [4, { arquivo: 'a.jpg' }, 1.5], [4, null, 1.5], [4, { arquivo: 'b.jpg' }, 0]])
    assert.strictEqual(an.cortarAbertura(abre(d), seg, em)[0].fotos.length, 1, 'curta, repetida, sem 2ª imagem ou desligado: não corta');
  const tela = cartao => require('./visual').htmlAnimado({ tipo: 'cena', duracao: 3, legendas: [], fotos: [], dados: { tela: 'x', destaque: '10', editoria: 'economia', indice: 1, total: 1, cartao } });
  assert.ok(/id="fcart"/.test(tela({ icone: 'grafico', fundo: '/tmp/f.jpg' })) && /Imagem ilustrativa<\/div>/.test(tela({ icone: 'grafico', fundo: '/tmp/f.jpg' })));
  assert.ok(!/id="fcart" src/.test(tela({ icone: 'grafico' })));
});

t('acervo por tema: tema pelas palavras, descanso de dias e imagem recusada que não volta', () => {
  const tm = require('./temas'), lista = tm.lerTemas(), ids = [];
  for (const x of lista) for (const i of x.imagens) {
    ids.push(x.tema + i.id);
    assert.ok(/^https:/.test(i.url) && i.credito && i.licenca && i.foco >= 0 && i.foco <= 100, x.tema + ' ' + i.id);
    assert.ok(!/NC|ND/.test(i.licenca), 'licença que deixa usar e modificar');
  }
  assert.strictEqual(new Set(ids).size, ids.length);
  const nomes = cena => tm.temasDaCena(cena, {}, lista).map(x => x.tema);
  assert.deepStrictEqual(nomes({ tela: 'Congresso aprova medida provisória' }), ['congresso']);
  assert.deepStrictEqual(nomes({ tela: 'Congresso dos EUA vota orçamento', editoria: 'mundo' }), [], 'prédio do Brasil não entra em notícia de fora');
  assert.deepStrictEqual(nomes({ tela: 'Gasolina sobe nos Estados Unidos' }), ['combustível'], 'bomba de gasolina serve em qualquer país');
  assert.deepStrictEqual(nomes({ tela: 'Temperatura do mar bate recorde' }), [], 'sem tema claro, segue a busca normal');
  assert.ok(nomes({ tela: 'Benefício de R$ 600' }).includes('dinheiro'));
  const agora = Date.parse('2026-12-28T12:00:00Z');
  const v = (id, dias, imagens, recusadas) => ({ id, video: { produzido_em: new Date(agora - dias * 86400000).toISOString(), imagens }, imagens_recusadas: recusadas });
  const m = tm.memoria([v('A', 2, [[{ id: 'pixabay:1' }, { id: 'agencia:9' }]]), v('B', 9, [[{ id: 'pixabay:2' }]], ['pixabay:3', 'tema:x']), v('C', 1, [[{ id: 'pixabay:4' }]], ['pixabay:5'])], 5, 'C', agora);
  assert.deepStrictEqual([...m.descansando], ['pixabay:1'], 'descansa a recente; a foto da matéria, a antiga e a própria pauta não');
  assert.deepStrictEqual([...m.recusadas], ['pixabay:3'], 'recusada em outra pauta não volta; a do acervo só sai com duas recusas');
  assert.strictEqual(tm.memoria([v('A', 1, [[{ id: 'p' }]])], 0, 'C', agora).descansando.size, 0, '0 desliga o descanso');
  const todas = tm.candidatas({ tela: 'Congresso aprova medida provisória' }, {}, new Set(), new Map(), lista).filter(x => x.tema === 'congresso');
  assert.ok(todas.length > 1);
  assert.notStrictEqual(tm.candidatas({ tela: 'Congresso aprova medida provisória' }, {}, new Set(), new Map([[todas[0].id, agora]]), lista)[0].id, todas[0].id, 'a que saiu por último vai para o fim');
  assert.ok(!tm.candidatas({ tela: 'Congresso aprova medida provisória' }, {}, new Set([todas[0].id]), new Map(), lista).some(x => x.id === todas[0].id));
  const cena = { noticia: 1, tela: 'x', imagem_mostra: 'plenário em Brasília', imagem_evita: 'Capitólio' };
  const pedido = require('./imagens').pedidoConferencia ? String(require('./imagens').pedidoConferencia({ tipo: 'foto', noticia: pr.contextoDaCena(pautaTeste(), cena).noticia })) : '';
  assert.ok(/PRECISA MOSTRAR: plenário em Brasília/.test(pedido) && /NÃO PODE APARECER: Capitólio/.test(pedido), 'o roteiro diz à conferência o que procurar e o que recusar');
});

t('acervo: imagem aprovada volta no refazer; termos novos mudam a chave; giro velho é apagado', () => {
  const ac = require('./acervo');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-acervo-'));
  try {
    const cena = { noticia: 3, editoria: 'esportes', imagens: ['soccer stadium'], imagem_ia: 'a stadium' };
    const k1 = ac.chave(cena, 0);
    assert.strictEqual(k1, ac.chave(Object.assign({}, cena), 0), 'a mesma cena dá a mesma chave');
    assert.notStrictEqual(k1, ac.chave(cena, 1));
    assert.notStrictEqual(k1, ac.chave(Object.assign({}, cena, { imagens: ['football fans'] }), 0), 'trocar os termos (revisor ou Igor) troca a imagem');
    const origem = path.join(pasta, 'origem.mp4'); fs.writeFileSync(origem, 'video');
    assert.ok(ac.guardar('G261207-1', k1, { arquivo: origem, credito: 'Pixabay / x', id: 'pixabayv:1', banco: 'video', video: true, conferida: true }, path.join(pasta, 'acervo')));
    const lida = ac.ler('G261207-1', k1, path.join(pasta, 'novo', 'foto0-0.jpg'), path.join(pasta, 'acervo'));
    assert.ok(lida.arquivo.endsWith('foto0-0.mp4') && fs.readFileSync(lida.arquivo, 'utf8') === 'video');
    assert.deepStrictEqual([lida.id, lida.video, lida.do_acervo], ['pixabayv:1', true, true]);
    assert.strictEqual(ac.ler('G261207-1', 'n9-f0-x', path.join(pasta, 'y.jpg'), path.join(pasta, 'acervo')), null);
    assert.strictEqual(ac.limpar(2, Date.now(), path.join(pasta, 'acervo')), 0);
    assert.strictEqual(ac.limpar(2, Date.now() + 3 * 86400000, path.join(pasta, 'acervo')), 1);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
  // o refazer só troca a imagem reclamada e nunca repete a recusada
  const p = pautaTeste();
  const porCena = [[{ id: 'openverse:a' }], [{ id: 'wikimedia:b' }], [{ id: 'pixabay:c' }, { id: 'pixabay:d' }]];
  const r1 = pr.imagensReclamadas(p, { motivos: ['no vídeo: 30s, a imagem da cena 3 mostra outro esporte'], trocas: [] }, porCena);
  assert.deepStrictEqual(r1, { noticias: [p.roteiro.cenas[2].noticia], ids: ['pixabay:c', 'pixabay:d'] });
  const r2 = pr.imagensReclamadas(p, { motivos: ['no vídeo: 00:21 o número da tela está errado'], trocas: [{ cena: 1, termos: 'x' }] }, porCena);
  assert.deepStrictEqual(r2.ids, ['openverse:a'], 'erro de texto não troca imagem; a troca pedida sim');
  const r3 = pr.imagensReclamadas(Object.assign({}, p, { categoria: 'atemporal' }), { motivos: [], trocas: [{ cena: 1, termos: 'x' }] }, porCena);
  assert.deepStrictEqual(r3, { noticias: [], ids: ['openverse:a'] }, 'estoque: troca só a imagem recusada, não as das outras partes');
  assert.deepStrictEqual(pr.creditosDasImagens([[{ credito: 'A / CC0' }, { credito: '', ia: true }], [{ credito: 'A / CC0' }, null]]), ['A / CC0']);
  // os créditos vão na legenda das redes
  const comCredito = Object.assign(pautaTeste(), { video: { creditos: ['Eurico Zimbres / CC BY-SA 2.5', 'Foto: Saulo Cruz/Agência Senado'] } });
  assert.ok(r.legendaRede(comCredito, 'instagram').includes('Imagens: Eurico Zimbres / CC BY-SA 2.5 · Foto: Saulo Cruz/Agência Senado'));
  assert.ok(!r.legendaRede(pautaTeste(), 'instagram').includes('Imagens:'));
  // o workflow traz e leva o acervo (cache do GitHub) e passa os segredos da conta própria da Cloudflare
  const wf = require('js-yaml').load(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'producao.yml'), 'utf8'));
  const passos = wf.jobs.video.steps;
  const iRest = passos.findIndex(x => x.uses === 'actions/cache/restore@v4'), iProd = passos.findIndex(x => x.run === 'node robo/producao.js'),
    iSave = passos.findIndex(x => x.uses === 'actions/cache/save@v4');
  assert.ok(iRest >= 0 && iRest < iProd && iProd < iSave, 'acervo: trazer antes, guardar depois');
  assert.strictEqual(passos[iSave].with.path, '.acervo');
  assert.ok(/always\(\)/.test(passos[iSave].if), 'guarda mesmo se a produção falhar');
  assert.ok(passos[iProd].env.CF_IMAGENS_TOKEN && passos[iProd].env.CF_IMAGENS_ACCOUNT_ID);
  assert.ok(fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8').includes('.acervo/'), 'o acervo nunca vai para o git');
});

t('cartões: política e economia viram tela de texto e números, sem foto; o ícone segue o assunto', () => {
  assert.deepStrictEqual(v.cartaoDaCena(cfg, { editoria: 'Política', tela: 'Senado aprova reforma' }), { icone: 'colunas' });
  assert.deepStrictEqual(v.cartaoDaCena(cfg, { editoria: 'economia', destaque: '+0,4%', tela: 'Inflação sobe' }), { icone: 'grafico' });
  assert.strictEqual(v.cartaoDaCena(cfg, { editoria: 'política', tela: 'STF julga lei da dosimetria' }).icone, 'balanca');
  assert.strictEqual(v.cartaoDaCena(cfg, { editoria: 'economia', destaque: 'R$ 56 bi', tela: 'Governo libera' }).icone, 'moeda');
  assert.strictEqual(v.cartaoDaCena(cfg, { editoria: 'esportes', tela: 'x' }), null);
  // no Varzeiro: arbitragem (lista ou mapa no config)
  assert.deepStrictEqual(v.cartaoDaCena({ cartoes: { arbitragem: 'apito' } }, { editoria: 'Arbitragem', tela: 'Juiz erra lance' }), { icone: 'apito' });
  assert.strictEqual(v.cartaoDaCena({ cartoes: { arbitragem: 'apito' } }, { editoria: 'arbitragem', tela: 'Cartão vermelho anulado' }).icone, 'cartoes');
  assert.ok(v.cartaoDaCena({ cartoes: ['economia'] }, { editoria: 'economia', tela: 'x' }));
  // a página do cartão: ícone, número grande, frase-chave; nenhuma foto; texto neutralizado
  const html = v.htmlAnimado({ tipo: 'cena', duracao: 4, legendas: [], fotos: [],
    dados: { tela: 'Inflação sobe', editoria: 'economia', destaque: '+0,4%', contexto: 'no mês <script>', cartao: { icone: 'grafico' }, indice: 1, total: 3 } });
  assert.ok(html.includes('class="cartao"') && html.includes('class="icone"') && html.includes('+0,4%') && html.includes('no mês &lt;script&gt;'));
  assert.ok(!html.includes('<img class="fx"') && !html.includes('id="cred"'), 'sem foto e sem rótulo de imagem');
  const parada = v.htmlTela('cena', { tela: 'Inflação sobe', editoria: 'economia', destaque: '+0,4%', contexto: 'no mês', cartao: { icone: 'grafico' } });
  assert.ok(parada.includes('+0,4%') && parada.includes('<svg') && !parada.includes('<img'));
  // o revisor não pede imagem para cena em cartão
  const rv = require('./revisor');
  const sozinho = Object.assign({}, cfg, { revisor: 'sozinho' });
  const p = pautaTeste();   // cena 2 é de política
  const d = rv.decidirVideo(p, { checagem: { problemas: [], duracao: 50 } }, sozinho, new Date('2026-11-24T09:00:00Z'),
    { problemas: ['no vídeo: 14s, sem foto na notícia 2'], trocas: [{ cena: 2, termos: 'congress' }] });
  assert.deepStrictEqual(d.trocas, []);
  // o roteiro pede o destaque e a frase-chave
  assert.ok(/contexto/.test(require('./prompts').ROTEIRO) && /CARTÃO/.test(require('./prompts').REVISOR_VIDEO));
});

// ================================================================== dados oficiais (08/12/2026)
t('dados oficiais: dólar/Selic/IPCA viram gráfico só na manchete de economia; "milhões de dólares" não', () => {
  const of = require('./dados_oficiais');
  const cena = (editoria, tela, fala = '', destaque = '') => ({ editoria, tela, fala, destaque, contexto: '' });
  assert.strictEqual(of.serieDaCena(cena('economia', 'Dólar sobe acima de cinco reais'), cfg).codigo, 1);
  assert.strictEqual(of.serieDaCena(cena('economia', 'Copom mantém a Selic'), cfg).codigo, 432);
  assert.strictEqual(of.serieDaCena(cena('economia', 'Inflação de outubro fica em 0,4%'), cfg).codigo, 433);
  assert.strictEqual(of.serieDaCena(cena('economia', 'IPCA desacelera', 'A inflação acumulada em doze meses caiu.'), cfg).codigo, 13522);
  assert.strictEqual(of.serieDaCena(cena('Brasil', 'Polícia apreende milhões de dólares'), cfg), null);
  assert.strictEqual(of.serieDaCena(cena('economia', 'Empresa capta 2 bilhões de dólares'), cfg), null);
  assert.strictEqual(of.serieDaCena(cena('política', 'Dólar sobe'), cfg), null, 'só nas editorias do config');
  assert.strictEqual(of.serieDaCena(cena('economia', 'Dólar sobe'), Object.assign({}, cfg, { graficos: false })), null);
});

t('dados oficiais: mapa só com 1 estado citado (com maiúscula) e cidade única do estado', () => {
  const of = require('./dados_oficiais');
  const cena = fala => ({ editoria: 'Brasil', fala });
  const muns = [{ id: 4102604, nome: 'Barracão' }, { id: 4106902, nome: 'Curitiba' }, { id: 4125506, nome: 'São José dos Pinhais' }];
  const pr = of.localDaCena(cena('No Paraná, o tornado atingiu a cidade de Barracão.'), cfg, muns);
  assert.deepStrictEqual([pr.uf, pr.sigla, pr.cidade, pr.nome_cidade], [41, 'PR', 4102604, 'Barracão']);
  assert.strictEqual(of.localDaCena(cena('No Paraná, chuva forte.'), cfg, muns).cidade, null, 'sem cidade: só o estado');
  assert.strictEqual(of.localDaCena(cena('No Paraná, chuva em Curitiba e em Barracão.'), cfg, muns).cidade, null, '2 cidades: só o estado');
  assert.strictEqual(of.localDaCena(cena('Chuva no Paraná e em Santa Catarina.'), cfg), null, '2 estados: sem mapa');
  assert.strictEqual(of.localDaCena(cena('Em Mato Grosso do Sul, seca.'), cfg).sigla, 'MS', 'MS ganha de MT');
  assert.strictEqual(of.localDaCena(cena('Em Porto Alegre, enchente.'), cfg).sigla, 'RS', 'capital sozinha vale');
  assert.strictEqual(of.localDaCena(cena('o rio paraná secou'), cfg), null, 'minúscula não é estado');
  assert.strictEqual(of.localDaCena({ editoria: 'política', fala: 'No Paraná, eleição.' }, cfg), null, 'só nas editorias do config');
  assert.strictEqual(of.localDaCena(cena('Na Bahia, festa em São José dos Pinhais.'), cfg, muns).cidade, 4125506);
});

t('dados oficiais: geometria do mapa cabe na caixa e dá zoom no estado e na cidade', () => {
  const of = require('./dados_oficiais');
  const q = (x0, y0, x1, y1, cod) => ({ properties: { codarea: cod }, geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] } });
  const ufs = { features: [q(-74, -34, -50, 5, '11'), q(-54, -27, -48, -22, '41')] };
  const muns = { features: [q(-53.7, -26.4, -53.4, -26.1, '4102604'), q(-50, -26, -49, -25, '4106902')] };
  const g = of.geometriaDoMapa(ufs, muns, 41, 4102604);
  assert.ok(g.estados.length === 2 && g.estados[1].alvo && g.estados[1].d.startsWith('M'));
  assert.ok(g.cam1.k > 1 && g.cam2.k > g.cam1.k, 'zoom cresce: Brasil → estado → cidade');
  assert.ok(g.pCid[0] > 72 && g.pCid[0] < 880 && g.pCid[1] > 380 && g.pCid[1] < 740, 'a cidade fica no meio da área do mapa (dentro da área segura)');
  assert.strictEqual(of.geometriaDoMapa(ufs, muns, 99, null), null);
});

t('gráfico e mapa nas telas animadas: linha de referência no número da fala, tempo pelo nome dito', () => {
  const pontos = [['01/09/2026', 5.1], ['01/10/2026', 5.0], ['03/11/2026', 5.5], ['03/12/2026', 5.61]].map(([data, v]) => ({ data, v }));
  const d = v.desenhoDoGrafico({ pontos }, 'R$ 5,60');
  assert.strictEqual(d.pts.length, 4);
  assert.ok(d.ref && d.ref.texto === 'R$ 5,60' && d.ref.y > 430 && d.ref.y < 860);
  assert.strictEqual(v.desenhoDoGrafico({ pontos }, 'R$ 9,00').ref, null, 'fora da escala: sem linha');
  assert.strictEqual(v.numeroDoDestaque('13,75%'), 13.75);
  assert.strictEqual(v.numeroDoDestaque('R$ 1.200'), 1200);
  const cena = { duracao: 10, legendas: [{ palavras: [{ p: 'No', inicio: 0.2 }, { p: 'Paraná,', inicio: 0.5 }, { p: 'em', inicio: 1 }, { p: 'Barracão.', inicio: 4 }] }] };
  assert.strictEqual(v.momentoDoNome(cena, 'Paraná', 9), 0.5);
  assert.strictEqual(v.momentoDoNome(cena, 'Barracão', 9), 4);
  assert.strictEqual(v.momentoDoNome(cena, 'Curitiba', 9), 9);
  const html = v.htmlAnimado({ tipo: 'cena', duracao: 10, legendas: cena.legendas.map(l => ({ inicio: 0, fim: 10, palavras: l.palavras.map(w => ({ ...w, fim: w.inicio + .3 })) })), fotos: [],
    dados: { tela: 'Dólar sobe', editoria: 'economia', destaque: 'R$ 5,60', grafico: { rotulo: 'Dólar · PTAX de venda', prefixo: 'R$ ', casas: 4, pontos } } });
  assert.ok(html.includes('class="grafico"') && html.includes('Banco Central') && html.includes('"grafico":{'));
  // na abertura o gráfico já nasce desenhado (o quadro 0 é a capa); nas notícias ele se desenha com a fala
  const abre = v.htmlAnimado({ tipo: 'gancho', duracao: 4, legendas: [], fotos: [],
    dados: { tela: 'Dólar sobe', editoria: 'economia', destaque: 'R$ 5,60', grafico: { rotulo: 'Dólar', prefixo: 'R$ ', casas: 4, pontos } } });
  assert.ok(abre.includes('"t0":-1,"t1":0') && html.includes('"t0":0.5'));
});

t('menos texto [motor]: aviso curto da imagem na tela (crédito na legenda da rede) e selo que repete o título some', () => {
  assert.strictEqual(v.rotuloDaImagem({ ia: true, credito: '' }), 'Imagem gerada por IA');
  assert.strictEqual(v.rotuloDaImagem({ video: true, credito: 'Pixabay/ana' }), 'Vídeo ilustrativo');
  assert.strictEqual(v.rotuloDaImagem({ credito: 'NASA / CC BY 2.0' }), 'Imagem ilustrativa');
  assert.ok(v.repeteNoTitulo('Gasolina chega a *R$ 6,41* o litro', 'R$ 6,41'));
  assert.ok(!v.repeteNoTitulo('Gasolina sobe pela 3ª vez', 'R$ 6,41') && !v.repeteNoTitulo('x', ''));
  const foto = (tela, f) => v.htmlAnimado({ tipo: 'cena', duracao: 3, legendas: [], fotos: [Object.assign({ arquivo: '/tmp/a.jpg', inicio: 0, fim: 3 }, f)],
    dados: { tela, destaque: 'R$ 6,41', fonte: 'g1', indice: 1, total: 3 } });
  const repete = foto('Gasolina chega a *R$ 6,41*', { credito: 'Pixabay/ana' }), nao = foto('Gasolina sobe de novo', { credito: 'NASA / CC BY 2.0' });
  assert.ok(!repete.includes('class="destaque"') && nao.includes('class="destaque"'), 'selo só quando o título não mostra o número');
  assert.ok(!repete.includes('Pixabay/ana') && !nao.includes('CC BY'), 'autor e licença não vão para a tela');
  assert.ok(foto('x', { ia: true }).includes('>Imagem gerada por IA<'), 'imagem de IA sempre marcada na tela');
  // o plano B (telas paradas) também marca a imagem de IA
  assert.ok(v.htmlTela('cena', { tela: 'x', imagem: '/tmp/a.jpg', credito: '', ia: true, indice: 1, total: 2 }).includes('Imagem gerada por IA'));
  // o cartão é o desenho do número: lá o número grande fica mesmo repetindo o título
  assert.ok(v.htmlAnimado({ tipo: 'cena', duracao: 3, legendas: [], fotos: [], dados: { tela: 'Corte de *R$ 7 bi*', destaque: 'R$ 7 bi', cartao: { icone: 'moeda' }, indice: 1, total: 2 } }).includes('class="destaque"'));
  // e o crédito completo continua na legenda das redes
  const p = pautaTeste(); p.video = { creditos: ['NASA / CC BY 2.0'] };
  assert.ok(r.legendaRede(p, 'instagram').includes('Imagens: NASA / CC BY 2.0'));
});

t('trilhas próprias [motor]: mesma receita = mesma música; canais com músicas diferentes; sorteio evita as últimas 5', () => {
  const co = require('./compor'), tr = require('./trilhas');
  const a = co.receita('Giro 60', 'noticia', 1);
  assert.deepStrictEqual(a, co.receita('Giro 60', 'noticia', 1), 'a receita não muda');
  assert.notDeepStrictEqual(co.receita('VARzeiro', 'noticia', 1), a, 'outro canal, outra música');
  assert.ok(co.receita('VARzeiro', 'esporte', 2).bpm >= 116, 'a paleta manda no andamento');
  const hash = x => require('crypto').createHash('md5').update(x).digest('hex');
  const w1 = co.wav(co.nivelar(co.renderizar(a, 2))), w2 = co.wav(co.nivelar(co.renderizar(a, 2)));
  assert.strictEqual(hash(w1), hash(w2), 'a mesma receita gera os mesmos bytes');
  assert.strictEqual(w1.length, 44 + Math.floor(2 * 44100) * 4, 'WAV estéreo de 16 bits, 2 s');
  assert.ok(co.compassos(100) % 4 === 0 && co.compassos(100) * 2.4 > 55, 'trilha de ~64 s em compassos inteiros');
  // volume parelho: média ~-20 dB, pico abaixo de -2 dB
  const s = co.nivelar(co.renderizar(co.receita('Giro 60', 'noticia', 2), 3));
  let q = 0, pico = 0; for (const x of s.L) { q += x * x; pico = Math.max(pico, Math.abs(x)); }
  assert.ok(Math.abs(20 * Math.log10(Math.sqrt(q / s.L.length)) + 20) < 2.5 && pico <= Math.pow(10, -2 / 20) + 1e-6);
  // sorteio: com a pasta de verdade, nunca repete as últimas usadas (até 5)
  const cat = tr.lerCatalogo();
  if (cat.length > 1) {
    const ultimas = cat.slice(0, Math.min(5, cat.length - 1)).map(t => t.arquivo);
    for (let i = 0; i < 20; i++) assert.ok(!ultimas.includes(tr.sortearTrilha(cat, ultimas, () => i / 20).arquivo));
  }
  assert.ok(cfg.trilhas && co.PALETAS[cfg.trilhas.paleta], 'config.yml → trilhas.paleta existe');
});

t('nada que envelhece [motor]: sem data na tela e sem selo manhã/noite (interruptores no config); o viral mantém o dele', () => {
  assert.strictEqual(cfg.data_na_tela, false);
  assert.strictEqual(cfg.serie_na_tela, false);
  assert.strictEqual(r.cfgDoFormato(cfg, { edicao: { formato: 'viral' } }).serie_na_tela, true, 'o viral mostra "Checagem do viral"');
  assert.strictEqual(r.cfgDoFormato(cfg, { edicao: { nome: 'manhã' } }).serie_na_tela, false);
  // abertura sem série: mostra a editoria da 1ª notícia, na cor dela; sem rótulo, nem a caixa da data
  const abre = v.htmlAnimado({ tipo: 'gancho', duracao: 3, legendas: [], fotos: [], dados: { tela: 'x', editoria: 'economia', serie: '', rotulo: '' } });
  assert.ok(abre.includes('>economia</div>') && abre.includes(v.corEditoria('economia')) && !abre.includes('class="data"'));
  assert.ok(!/manh|Resumo do dia/i.test(abre));
  const comSelo = v.htmlAnimado({ tipo: 'gancho', duracao: 3, legendas: [], fotos: [], dados: { tela: 'x', editoria: 'economia', serie: 'Checagem do viral', rotulo: 'sex., 18/12' } });
  assert.ok(comSelo.includes('>Checagem do viral</div>') && comSelo.includes('class="data"'), 'ligado, volta como antes');
  const cena = v.htmlTela('cena', { tela: 'x', editoria: 'brasil', rotulo: '', indice: 1, total: 3 });
  assert.ok(!cena.includes('class="data"'));
  assert.ok(v.htmlTela('gancho', { tela: 'x', editoria: 'mundo', serie: '' }).includes('>mundo</div>'), 'plano B igual');
  // o fechamento continua com o horário dos giros (não envelhece)
  assert.ok(v.htmlAnimado({ tipo: 'fechamento', duracao: 2, legendas: [], fotos: [], dados: { rotulo: 'às 07h30 e às 18h30' } }).includes('07h30'));
});

t('quadro 0 e loop [motor]: a montagem final não escurece o começo (capa) nem o fim (o loop emenda sem preto)', () => {
  const f = require('./video').filtroImagem();
  assert.ok(!/fade/.test(f), 'sem fade na imagem');
});

t('efeitos sonoros: soam entre notícias comuns e na chamada; notícia séria cala também a abertura', () => {
  const fx = require('./efeitos');
  const roteiro = { gancho_fala: 'Incêndio deixa mortos', cenas: [{ noticia: 1, fala: 'Incêndio deixou catorze mortos.' },
    { noticia: 2, fala: 'Estádio novo abre em março.' }, { noticia: 3, fala: 'Banco vende chip pelo aplicativo.' }] };
  const cenas = [{ tipo: 'gancho', cena: -1, inicioGlobal: 0 }, { tipo: 'cena', cena: 0, inicioGlobal: 3 }, { tipo: 'cena', cena: 1, inicioGlobal: 9 },
    { tipo: 'cena', cena: 2, inicioGlobal: 17, chamada: { inicio: 6 } }];
  const ligado = { efeitos_sonoros: { ativo: true } };
  assert.deepStrictEqual(fx.planejar(fx.cenasParaEfeitos(cenas, roteiro), ligado).map(e => e.som + ' ' + e.em), ['sopro 16.8', 'pop 23']);
  assert.deepStrictEqual(fx.planejar(fx.cenasParaEfeitos(cenas, roteiro), {}), [], 'sem ligar no config, nada muda');
});

t('tela final [motor]: a despedida vai por cima da última notícia (modo junto); modo tela mantém a tela própria', () => {
  const an = require('./animacao');
  const segs = [{ tipo: 'gancho', cena: -1, tela: 'G', legenda: 'g', duracao: 2 },
    { tipo: 'cena', cena: 0, tela: 'A', legenda: 'a', duracao: 3, foto: 0 },
    { tipo: 'cena', cena: 1, tela: 'B', legenda: 'b1', duracao: 3, foto: 0 }, { tipo: 'cena', cena: 1, tela: 'B', legenda: 'b2', duracao: 2, foto: 1 },
    { tipo: 'fechamento', cena: -2, tela: 'Amanhã cedo tem *mais*', legenda: 'Esse foi o resumo', duracao: 2.5 },
    { tipo: 'fechamento', cena: -2, tela: 'Amanhã cedo tem *mais*', legenda: 'segue o canal', duracao: 1.5 }];
  const j = an.juntarFechamento(segs, 'junto');
  assert.ok(!j.some(x => x.tipo === 'fechamento'), 'sem cena de fechamento separada');
  assert.deepStrictEqual(j.slice(-2).map(x => [x.tipo, x.cena, x.foto, x.tela, x.chamada]), [['cena', 1, 1, 'B', 'Amanhã cedo tem *mais*'], ['cena', 1, 1, 'B', 'Amanhã cedo tem *mais*']]);
  assert.strictEqual(segs[4].tipo, 'fechamento', 'os segmentos originais não mudam (resumo da semana e áudio)');
  assert.strictEqual(an.juntarFechamento(segs, 'tela'), segs);
  const cenas = an.linhaDoTempo(j, () => null, s => ({ tela: s.tela }));
  assert.strictEqual(cenas.length, 3);
  assert.deepStrictEqual(cenas[2].chamada, { inicio: 5, tela: 'Amanhã cedo tem *mais*' }, 'a chamada entra quando a despedida começa');
  assert.strictEqual(cenas[2].duracao, 9, 'a duração total do vídeo não muda (só some a tela parada)');
  const h = v.htmlAnimado(Object.assign({}, cenas[2], { dados: { tela: 'B', indice: 2, total: 2, botao: 'SEGUE O CANAL' } }));
  assert.ok(h.includes('id="chamada"') && h.includes('<b class="am">mais</b>') && h.includes('SEGUE O CANAL') && h.includes('"chamada":5'));
  // plano B (telas paradas) e textos do config
  assert.ok(v.htmlTela('cena', { tela: 'B', chamada: 'Amanhã cedo tem *mais*', botao: 'SIGA', indice: 2, total: 2 }).includes('>SIGA<'));
  assert.ok(v.htmlAnimado({ tipo: 'fechamento', duracao: 2, legendas: [], fotos: [], dados: { botao: 'SIGA JÁ', frase: 'Frase nova' } }).includes('SIGA JÁ'));
  assert.ok(cfg.fechamento && cfg.fechamento.modo === 'junto' && cfg.fechamento.botao, 'config.yml → fechamento');
});

// ================================================================== largada (Cloudflare, 02/12/2026)
t('largada: cada horário do config.yml tem o cron de reserva no pautas.yml (Brasília = UTC−3)', () => {
  const yml = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'pautas.yml'), 'utf8');
  assert.ok(Array.isArray(cfg.largadas) && cfg.largadas.length, 'falta largadas no config.yml');
  for (const h of cfg.largadas) {
    const [hh, mm] = String(h).split(':').map(Number);
    // a largada do viral só roda nos dias dele (ter, qui, sáb = 2,4,6)
    const dias = cfg.viral && h === cfg.viral.largada ? '2,4,6' : '*';
    assert.ok(yml.includes("cron: '" + mm + ' ' + ((hh + 3) % 24) + ' * * ' + dias + "'"), 'sem cron de reserva para a largada ' + h);
  }
  assert.ok(/repository_dispatch:[\s\S]*largada/.test(yml), 'pautas.yml não atende a largada');
});

/// ------------------------------------------------------------------ vigia de riscos (10/12/2026): dados/cotas.json
t('cotas: soma o uso do dia, zera na hora certa e guarda quando acabou', () => {
  const q = require('./cotas');
  const agora = new Date('2026-12-10T15:00:00Z');
  // primeira vez: arquivo vazio, 2 imagens e a cota do Gemini acabou
  const uso = { imagens: { usado: 116, esgotada_em: null, conta: 'cloudflare-abc123' }, gemini: { usado: 3, esgotada_em: '2026-12-10T14:00:00.000Z', conta: 'gemini-def456' } };
  const a = q.mesclar({}, uso, null, agora);
  assert.strictEqual(a.atualizado_em, '2026-12-10T15:00:00.000Z');
  const img = a.cotas.find(x => x.nome === 'Imagens (Cloudflare)');
  assert.deepStrictEqual(img, { nome: 'Imagens (Cloudflare)', usado: 116, limite: 10000, unidade: 'neurons',
    zera_em: '2026-12-11T00:00:00.000Z', esgotada_em: null, conta: 'cloudflare-abc123' });
  assert.strictEqual(a.cotas.find(x => x.nome === 'Texto (Gemini)').esgotada_em, '2026-12-10T14:00:00.000Z');
  assert.strictEqual(a.cotas.find(x => x.nome === 'Texto (Gemini)').zera_em, '2026-12-11T08:00:00.000Z', 'meia-noite na Califórnia (inverno: UTC-8)');
  assert.ok(!a.cotas.find(x => x.nome === 'Busca (Tavily)'), 'cota nunca usada não aparece');
  assert.deepStrictEqual(a.producao, { ultima_ok: null, falhas_seguidas: 0, ultimo_erro: '' });
  // mesma tarde: soma; a hora em que acabou continua lá
  const b = q.mesclar(a, { imagens: { usado: 58 } }, null, new Date('2026-12-10T20:00:00Z'));
  assert.strictEqual(b.cotas.find(x => x.nome === 'Imagens (Cloudflare)').usado, 174);
  assert.strictEqual(b.cotas.find(x => x.nome === 'Texto (Gemini)').usado, 3);
  assert.strictEqual(b.cotas.find(x => x.nome === 'Imagens (Cloudflare)').conta, 'cloudflare-abc123');
  // passou da meia-noite UTC (21h de Brasília): a Cloudflare zera, o Gemini (Califórnia) ainda não
  const d = q.mesclar(b, { imagens: { usado: 58 } }, null, new Date('2026-12-11T01:00:00Z'));
  assert.strictEqual(d.cotas.find(x => x.nome === 'Imagens (Cloudflare)').usado, 58);
  assert.strictEqual(d.cotas.find(x => x.nome === 'Texto (Gemini)').usado, 3);
  // Tavily: zera no dia 1º do mês
  assert.strictEqual(q.zeraEm('mes', agora), '2027-01-01T00:00:00.000Z');
  // serviço sem hora de zerar conhecida (Pixabay): conta por dia UTC
  const p1 = q.mesclar({}, { pixabay: { usado: 5 } }, null, agora);
  assert.strictEqual(p1.cotas[0].zera_em, null);
  assert.strictEqual(q.mesclar(p1, { pixabay: { usado: 1 } }, null, new Date('2026-12-10T22:00:00Z')).cotas[0].usado, 6);
  assert.strictEqual(q.mesclar(p1, { pixabay: { usado: 1 } }, null, new Date('2026-12-11T09:00:00Z')).cotas[0].usado, 1);
});

t('cotas: produção conta falhas seguidas (até as escondidas do Actions) e zera quando um vídeo fica pronto', () => {
  const q = require('./cotas');
  let e = q.mesclar({}, {}, { ok: false, erro: 'cota grátis de imagens da Cloudflare esgotada' }, new Date('2026-12-10T10:00:00Z'));
  e = q.mesclar(e, {}, { ok: false, erro: new Error('Gemini: HTTP 503') }, new Date('2026-12-10T11:00:00Z'));
  assert.strictEqual(e.producao.falhas_seguidas, 2);
  assert.strictEqual(e.producao.ultimo_erro, 'Gemini: HTTP 503');
  e = q.mesclar(e, {}, null, new Date('2026-12-10T12:00:00Z'));   // rodada sem produção (pautas): não mexe
  assert.strictEqual(e.producao.falhas_seguidas, 2);
  e = q.mesclar(e, {}, { ok: true }, new Date('2026-12-10T13:00:00Z'));
  assert.deepStrictEqual(e.producao, { ultima_ok: '2026-12-10T13:00:00.000Z', falhas_seguidas: 0, ultimo_erro: '' });
});

t('cotas: nunca grava chave (apelido da conta e erro limpo)', () => {
  const q = require('./cotas');
  const chave = 'AIzaSyD-exemploDeChaveFalsa1234567890abc';
  const ap = q.apelido('gemini', chave);
  assert.match(ap, /^gemini-[0-9a-f]{6}$/);
  assert.strictEqual(ap, q.apelido('gemini', chave), 'mesma chave, mesmo apelido (assim a Central vê cota dividida)');
  assert.notStrictEqual(ap, q.apelido('gemini', chave + 'x'));
  assert.strictEqual(q.apelido('pixabay', ''), 'pixabay-sem-chave');
  const sujo = q.limparErro('falhou https://pixabay.com/api/?key=12345-abcdef&q=bode com ' + chave + ' e Bearer tok.en.123');
  assert.ok(!sujo.includes(chave) && !sujo.includes('12345-abcdef') && !sujo.includes('tok.en.123'), sujo);
  assert.ok(q.limparErro('x'.repeat(10) + ' ' + 'y '.repeat(200)).length <= 120);
});

t('cotas: neurons por imagem e "429" que é cota do dia (Google, Cloudflare, Groq)', () => {
  const q = require('./cotas');
  assert.strictEqual(q.neuronsFlux(4), 58);
  assert.ok(q.ehCotaDiariaGoogle('HTTP 429 {"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}'));
  assert.ok(q.ehCotaDiariaGoogle('Quota exceeded for metric: generativelanguage.googleapis.com/generate_requests_per_model_per_day'));
  assert.ok(!q.ehCotaDiariaGoogle('HTTP 429 GenerateRequestsPerMinutePerProjectPerModel-FreeTier'));
  assert.ok(q.ehCotaDiariaCloudflare('{"errors":[{"message":"you have used up your daily free allocation of 10,000 neurons","code":4006}]}'));
  assert.ok(!q.ehCotaDiariaCloudflare('{"errors":[{"message":"Capacity temporarily exceeded","code":3040}]}'));
  assert.ok(q.ehCotaDiariaGroq('Rate limit reached for model gpt-oss-120b on requests per day (RPD): Limit 1000, Used 1000'));
  assert.ok(!q.ehCotaDiariaGroq('Rate limit reached on tokens per minute (TPM): Limit 8000'));
});

t('cotas: grava dados/cotas.json no fim da rodada (arquivo de teste) e não grava sem nada anotado', () => {
  const q = require('./cotas');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cotas-'));
  const antes = Object.assign({}, q.CONFIG);
  try {
    Object.assign(q.CONFIG, { arquivo: path.join(pasta, 'dados', 'cotas.json'), ligado: true });
    assert.strictEqual(q.salvar(), null, 'nada anotado: não grava');
    q.contar('imagens', 58, 'cloudflare-abc123');
    q.esgotou('imagens', 'cloudflare-abc123', new Date('2026-12-10T12:00:00Z'));
    q.producao(false, 'cota grátis de imagens da Cloudflare esgotada');
    q.salvar(new Date('2026-12-10T12:00:01Z'));
    const lido = JSON.parse(fs.readFileSync(q.CONFIG.arquivo, 'utf8'));
    assert.strictEqual(lido.cotas[0].esgotada_em, '2026-12-10T12:00:00.000Z');
    assert.strictEqual(lido.producao.falhas_seguidas, 1);
    assert.strictEqual(q.salvar(), null, 'depois de gravar, a rodada começa do zero');
  } finally { Object.assign(q.CONFIG, antes); fs.rmSync(pasta, { recursive: true, force: true }); }
});

// ------------------------------------------------------------------ resumo da semana (16/12/2026, veio do VARzeiro)
{
  const sm = require('./semana');
  const hz = require('./horizontal');
  const yt = require('./youtube_envio');
  const agora = new Date('2026-12-20T15:00:00Z');   // domingo, 12h de Brasília
  const fonteT = (n, dominio) => ({ n, dominio, url: 'https://' + dominio + '/m' + n, titulo: 't', trecho: 'x', completo: '' });
  const not = (n, assunto) => ({ n, assunto, manchete: assunto, editoria: 'economia', fontes: [fonteT(1, 'g1.globo.com'), fonteT(2, 'uol.com.br')],
    checagem: { fato_central: assunto, afirmacoes: [{ texto: assunto, status: 'CONFIRMADO', fontes: [1, 2] }], veredito: 'PASSA' } });
  const cenaT = (n, tela) => ({ noticia: n, editoria: 'economia', tela, destaque: 'R$ 1.630', imagens: ['banknotes'], imagem_prompt: 'banknotes', fala: 'fala do giro ' + n });
  const giro = (id, criada, status, noticias, extra = {}) => Object.assign({ id, criada_em: criada, status, categoria: 'giro', edicao: { nome: 'manhã' },
    noticias, roteiro: { cenas: noticias.map(x => cenaT(x.n, 'Tela ' + id + ' ' + x.n)) } }, extra);
  const pautas = [
    giro('G261215-1', '2026-12-15T08:37:00Z', 'video_aprovado', [not(1, 'Governo define salário mínimo de 2027 em mil seiscentos reais'), not(2, 'Senado aprova reforma do setor elétrico')]),
    giro('G261218-2', '2026-12-18T18:37:00Z', 'agendada', [not(1, 'Senado aprova reforma do setor elétrico em votação final'), not(2, 'IBGE divulga inflação de novembro')]),
    giro('G261219-1', '2026-12-19T08:37:00Z', 'descartada', [not(1, 'Assunto descartado não entra')]),
    giro('G261210-1', '2026-12-10T08:37:00Z', 'video_aprovado', [not(1, 'Notícia velha fora da janela')]),
    giro('G261219-2', '2026-12-19T13:37:00Z', 'video_aprovado', [not(1, 'Viral do Pix taxado é falso')], { categoria: 'viral', edicao: { formato: 'viral' } }),
  ];

  t('semana: id, período e giros da semana (só os que foram ao ar, dentro da janela, sem a checagem do viral)', () => {
    assert.strictEqual(sm.idSemana(agora), 'S261220');
    assert.strictEqual(sm.rotuloSemana(agora, 7), '14 a 20/12');
    assert.strictEqual(sm.rotuloSemana(new Date('2026-12-02T15:00:00Z'), 7), '26/11 a 02/12');
    assert.deepStrictEqual(sm.girosDaSemana(pautas, agora, 7).map(p => p.id), ['G261215-1', 'G261218-2']);
  });

  t('semana: notícias sem repetir assunto (fica a mais nova), renumeradas, com a tela do giro', () => {
    const ns = sm.noticiasDaSemana(sm.girosDaSemana(pautas, agora, 7));
    assert.deepStrictEqual(ns.map(n => n.n), [1, 2, 3]);
    assert.deepStrictEqual(ns.map(n => n._pauta), ['G261215-1', 'G261218-2', 'G261218-2'], 'a reforma de 15/12 sai: voltou em 18/12');
    assert.strictEqual(ns[1]._cena.tela, 'Tela G261218-2 1');
    const bloco = sm.blocoParaIA(ns);
    assert.ok(bloco.includes('NOTÍCIA 2 [economia] · foi ao ar na sexta, 18/12') && bloco.includes('Como saiu no giro: "fala do giro 1"'));
  });

  t('semana: o roteiro usa a tela do giro e a fala da IA; nada de notícia inventada ou repetida', () => {
    const ns = sm.noticiasDaSemana(sm.girosDaSemana(pautas, agora, 7));
    const k = sm.arrumarSemana({ gancho_fala: 'A semana teve salário mínimo novo.', gancho_tela: 'A semana', titulo: 'Resumo da semana: tudo | Giro sessenta',
      capa_texto: '*Salário mínimo*', descricao: 'd', pergunta: 'Qual notícia mais mexeu com você? 👇', hashtags: ['noticias'],
      cenas: [{ noticia: 2, capitulo: 'Reforma elétrica aprovada', fala: 'Fala longa.' }, { noticia: 2, fala: 'repetida' }, { noticia: 9, fala: 'inventada' },
        { noticia: 1, capitulo: '', fala: 'Outra.' }] }, ns, Object.assign({}, sm.PADRAO, { noticias_max: 8 }));
    assert.deepStrictEqual(k.cenas.map(x => x.noticia), [2, 1]);
    assert.strictEqual(k.cenas[0].tela, 'Tela G261218-2 1', 'tela do giro');
    assert.strictEqual(k.cenas[0].fala, 'Fala longa.', 'fala da IA');
    assert.strictEqual(k.cenas[1].capitulo, 'Tela G261215-1 1', 'sem capítulo: usa a manchete');
    assert.strictEqual(k.titulo, 'Resumo da semana: tudo | Giro 60');
    assert.strictEqual(k.capa_texto, 'Salário mínimo');
    assert.ok(k.fechamento_fala.endsWith('conta nos comentários: qual notícia mais mexeu com você?') && !/👇/u.test(k.fechamento_fala));
    // "Giro 60" é a única exceção a algarismo na fala (as travas aceitam)
    assert.ok(!r.travas(Object.assign({}, k, { gancho_fala: 'x' }), ns, Object.assign({}, cfg, { duracao_min_seg: 0, duracao_max_seg: 9999 })).some(a => /algarismo/.test(a)));
  });

  t('semana: alertas graves travam o envio; na dúvida o capítulo sai (se sobrarem notícias)', () => {
    const { graves, avisos } = sm.separarAlertas(['notícia 2: detalhe sem fonte: data', 'abertura longa (13 palavras)', 'duração estimada de 600 s, fora da faixa']);
    assert.deepStrictEqual(graves, ['notícia 2: detalhe sem fonte: data']);
    assert.deepStrictEqual(avisos, ['duração estimada de 600 s, fora da faixa']);
    const rot = () => ({ cenas: [1, 2, 3, 4, 5].map(n => ({ noticia: n })) });
    const c1 = sm.cortarCapitulos(rot(), ['notícia 2: opinião/adjetivo: x', 'título: detalhe sem fonte'], 4);
    assert.deepStrictEqual(c1.roteiro.cenas.map(x => x.noticia), [1, 3, 4, 5]);
    assert.deepStrictEqual(c1.cortadas, [2]);
    assert.deepStrictEqual(c1.resto, ['título: detalhe sem fonte'], 'problema fora de capítulo continua travando');
    const c3 = sm.cortarCapitulos(rot(), ['detalhe sem fonte: cena 3: "as negociações continuam nos bastidores"'], 4);
    assert.deepStrictEqual(c3.cortadas, [3], '"cena 3" é a posição no roteiro');
    assert.deepStrictEqual(c3.resto, []);
    const c2 = sm.cortarCapitulos(rot(), ['notícia 1: x', 'notícia 2: x'], 4);
    assert.strictEqual(c2.roteiro.cenas.length, 5, 'sobrariam 3: não corta, segura o envio');
    assert.strictEqual(c2.resto.length, 2);
    const curto = { gancho_fala: 'Abertura curta.', cenas: [{ fala: 'palavra '.repeat(100) }] };
    assert.ok(sm.curtoDemais(curto, sm.PADRAO) > 0);
    curto.cenas[0].fala = 'palavra '.repeat(800);
    assert.strictEqual(sm.curtoDemais(curto, sm.PADRAO), 0);
  });

  t('semana: capítulos do YouTube (0:00, nada abaixo de 10 s) e o painel com a marca do Giro 60', () => {
    const segs = [{ tipo: 'gancho', cena: -1, duracao: 4 }, { tipo: 'cena', cena: 0, duracao: 20 }, { tipo: 'cena', cena: 0, duracao: 15 },
      { tipo: 'cena', cena: 1, duracao: 6 }, { tipo: 'cena', cena: 2, duracao: 40 }, { tipo: 'fechamento', cena: -2, duracao: 8 }];
    const caps = hz.capitulos(segs, { cenas: [{ capitulo: 'Salário mínimo' }, { tela: 'Dólar *cai*' }, { capitulo: 'Dengue' }] });
    assert.deepStrictEqual(caps.painel.map(p => [p.tipo, p.inicio, p.fim]), [['gancho', 0, 4], ['cena', 4, 39], ['cena', 39, 45], ['cena', 45, 85], ['fechamento', 85, 93]]);
    assert.deepStrictEqual(caps.youtube, [{ inicio: 0, titulo: 'Salário mínimo' }, { inicio: 39, titulo: 'Dólar cai e Dengue' }]);
    assert.strictEqual(hz.textoCapitulos(caps.youtube), '0:00 Salário mínimo\n0:39 Dólar cai e Dengue');
    assert.strictEqual(hz.tempo(3725), '1:02:05');
    assert.strictEqual(hz.bitratePrevia(360), 891);
    assert.strictEqual(hz.bitratePrevia(10), 1500);
    assert.strictEqual(hz.bitratePrevia(5000), 250);
    const html = hz.htmlPainel({ semana: '14 a 20/12', titulos: ['A', 'B'], atual: 1 });
    assert.ok(html.includes('Capítulo 2 de 2') && html.includes('>GIRO<') && !/VAR|ESPN/.test(html));
  });

  t('semana: descrição do YouTube e dados do envio (público, marcado como IA, Notícias, canal certo)', () => {
    const d = sm.descricaoYoutube({ descricao: 'Tudo da semana.', pergunta: 'Qual? 👇', hashtags: ['brasil'] }, '0:00 A',
      [{ dominio: 'g1.globo.com', url: 'https://g1.globo.com/x' }], ['Foto: Fulano (CC BY 4.0)']);
    assert.ok(d.startsWith('Tudo da semana.') && d.includes('Capítulos:\n0:00 A') && d.includes('https://g1.globo.com/x') &&
      d.includes('Imagens: Foto: Fulano (CC BY 4.0)') && d.includes(r.AVISO_IA) && d.includes('#giro60'));
    const m = yt.metadados({ titulo: 'Resumo <da> semana', descricao: 'x', tags: ['noticias'] });
    assert.strictEqual(m.snippet.title, 'Resumo da semana');
    assert.strictEqual(m.snippet.categoryId, '25');
    assert.strictEqual(m.status.privacyStatus, 'public');
    assert.strictEqual(m.status.containsSyntheticMedia, true);
    assert.strictEqual(yt.limpo('a'.repeat(120), 100).length, 100);
    assert.ok(yt.canalCerto('Giro 60', 'giro60') && yt.canalCerto('canalgiro60', 'giro60') && !yt.canalCerto('VARzeiro', 'giro60'));
  });

  t('semana: narração em partes e mais fotos por capítulo longo', () => {
    assert.deepStrictEqual(pr.gruposDeBlocos(7, 3), [[0, 1, 2], [3, 4, 5], [6]]);
    assert.deepStrictEqual(pr.gruposDeBlocos(2, 3), [[0, 1]]);
    const segs = () => [{ tipo: 'cena', cena: 0, duracao: 40 }];
    assert.strictEqual(pr.planoDeFotos(segs()).get(0), 3, 'giro: no máximo 3');
    assert.strictEqual(pr.planoDeFotos(segs(), 6).get(0), 6, 'resumo: até 6');
  });
}

// largada.mjs é do Worker (módulo ES): carrega à parte e só então fecha a contagem
import('../cloudflare/largada.mjs').then(L => {
  t('largada: próxima no minuto certo, de hoje ou de amanhã, e nunca a mesma duas vezes', () => {
    const ms = s => Date.parse(s);
    assert.deepStrictEqual(L.horarios('05:37, 15:37,x,25:00'), ['05:37', '15:37']);
    // 02/12 às 4h (Brasília) = 07:00 UTC → a próxima é 5h37 de hoje = 08:37 UTC
    assert.strictEqual(new Date(L.proximaLargada('05:37,15:37', ms('2026-12-02T07:00:00Z'))).toISOString(), '2026-12-02T08:37:00.000Z');
    // 23h de Brasília (02:00 UTC do dia 3) → amanhã 5h37 = 03/12 08:37 UTC
    assert.strictEqual(new Date(L.proximaLargada('05:37,15:37', ms('2026-12-03T02:00:00Z'))).toISOString(), '2026-12-03T08:37:00.000Z');
    assert.strictEqual(L.proximaLargada('', ms('2026-12-02T07:00:00Z')), null);
    // despertador tocou 3 min depois: ainda dá a largada; se já foi dada, não repete; 40 min depois, deixa para a reserva
    const v = L.largadaVencida('05:37', ms('2026-12-02T08:40:00Z'));
    assert.strictEqual(new Date(v).toISOString(), '2026-12-02T08:37:00.000Z');
    assert.strictEqual(L.largadaVencida('05:37', ms('2026-12-02T08:40:00Z'), v), null);
    assert.strictEqual(L.largadaVencida('05:37', ms('2026-12-02T09:17:00Z')), null);
  });
  return testesConferencia().then(testesReserva).then(testesQuadroZero).then(testesAreaSegura);
}).then(() => {
  return filmagemComDefeito();
}).then(async () => {
  await testeVideoSemTelegram();
  await testeConferenciaYoutube();
  await testeYoutubeDireto();
  console.log('\n' + n + ' testes passaram.');
}).catch(e => { console.error(e); process.exit(1); });

// 20/12/2026 (veio do VARzeiro): se a filmagem animada falha (cena que não fica pronta, Chrome que não abre, FFmpeg que
// não existe aqui no teste), o erro VOLTA para a produção, que monta com as telas paradas. Antes, o erro do FFmpeg
// estourava solto e derrubava o robô (sem plano B).
async function filmagemComDefeito() {
  const anim = require('./animacao');
  const cena = { tipo: 'gancho', duracao: 1, legendas: [], fotos: [], dados: { tela: 'x' }, inicioGlobal: 0 };
  const destino = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'teste-filma-')), 'sem-som.mp4');
  const naoFicaPronta = async () => ({ close: async () => {}, newPage: async () => ({
    goto: async () => {}, waitForFunction: async () => { throw new Error('Timeout 20000ms exceeded'); } }) });
  await assert.rejects(anim.filmar([cena], destino, 24, naoFicaPronta), /cena 1 \(gancho\) não ficou pronta/);
  await assert.rejects(anim.filmar([cena], destino, 24, async () => { throw new Error('Chrome não encontrado'); }), /Chrome não encontrado/);
  await new Promise(ok => setTimeout(ok, 300));   // dá tempo de um erro solto do FFmpeg aparecer (e derrubar o teste)
  n++; console.log('✅ animação: filmagem com defeito devolve o erro de verdade (para voltar às telas paradas)');
}

// Conferência das imagens de IA (04/12/2026, veio do Sabia Não): gerador e conferente de mentira, sem internet.
async function testesConferencia() {
  const im = require('./imagens');
  const ta = async (nome, f) => { await f(); n++; console.log('✅ ' + nome); };
  const cfgImg = extra => Object.assign({}, c.lerConfig(), { conferir_imagens: true, tentativas_imagem: 3 }, extra);
  const falso = respostas => {
    const pedidos = []; let i = 0;
    return { pedidos, gerar: async (p, d) => { pedidos.push(p); return d; },
      conferir: async () => { const r = respostas[i++]; if (r instanceof Error) throw r; return r; } };
  };
  await ta('conferência da imagem: só aprova quando a IA diz "aprovada" com todas as letras', async () => {
    assert.deepStrictEqual(im.lerVeredito({ aprovada: true, problemas: [] }), { aprovada: true, problemas: [] });
    assert.deepStrictEqual(im.lerVeredito({ aprovada: false, problemas: ['pessoa com três braços'] }).problemas, ['pessoa com três braços']);
    assert.strictEqual(im.lerVeredito({ aprovada: false, problemas: [] }).problemas.length, 1);
    assert.strictEqual(im.lerVeredito(null).aprovada, false);
    assert.strictEqual(im.lerVeredito({ aprovada: 'sim' }).aprovada, false);
    assert.ok(im.ESTILO.includes('one head each'), 'o estilo pede anatomia normal');
    assert.ok(require('./prompts').CONFERE_IMAGEM.includes('anatomia'));
  });
  await ta('imagem reprovada é gerada de novo, com reforço de anatomia, até passar', async () => {
    im.CONFERENCIA.desligada = false;
    const f = falso([{ aprovada: false, problemas: ['corpos fundidos'] }, { aprovada: true, problemas: [] }]);
    const res = await im.gerarConferida('a goat', 'x.jpg', { cfg: cfgImg(), gerar: f.gerar, conferir: f.conferir });
    assert.deepStrictEqual([res.aprovada, res.tentativas], [true, 2]);
    assert.deepStrictEqual(f.pedidos, ['a goat', 'a goat' + im.REFORCO]);
  });
  await ta('imagem que nunca passa: para nas tentativas do config e devolve reprovada (a cena vai para a foto de banco)', async () => {
    im.CONFERENCIA.desligada = false;
    const ruim = { aprovada: false, problemas: ['cavalo no lugar da cabra'] };
    const f = falso([ruim, ruim, ruim, ruim]);
    const res = await im.gerarConferida('a goat', 'x.jpg', { cfg: cfgImg(), gerar: f.gerar, conferir: f.conferir });
    assert.strictEqual(f.pedidos.length, 3);
    assert.strictEqual(res.aprovada, false);
    assert.deepStrictEqual(res.problemas, ['cavalo no lugar da cabra']);
  });
  await ta('conferência fora do ar: o vídeo segue e para de conferir; conferir_imagens: false nem confere', async () => {
    im.CONFERENCIA.desligada = false;
    const f = falso([new Error('HTTP 429')]);
    assert.strictEqual((await im.gerarConferida('a goat', 'x.jpg', { cfg: cfgImg(), gerar: f.gerar, conferir: f.conferir })).aprovada, true);
    assert.strictEqual(im.CONFERENCIA.desligada, true);
    im.CONFERENCIA.desligada = false;
    const f2 = falso([]);
    const res = await im.gerarConferida('a goat', 'x.jpg', { cfg: cfgImg({ conferir_imagens: false }), gerar: f2.gerar, conferir: f2.conferir });
    assert.deepStrictEqual([res.aprovada, res.tentativas, f2.pedidos.length], [true, 1, 1]);
  });
  await testesBancos(ta);
}

// Bancos de imagem com conferência (07/12/2026): banco, internet e IA de mentira (nada sai da máquina).
async function testesBancos(ta) {
  const im = require('./imagens');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-bancos-'));
  const buscarDeVerdade = c.buscar, openverseDeVerdade = ft.BANCOS.openverse, wikiDeVerdade = ft.BANCOS.wikimedia;
  // "internet" falsa: qualquer endereço devolve uns bytes com o próprio endereço dentro
  c.buscar = async url => ({ ok: true, status: 200, arrayBuffer: async () => Buffer.from('img:' + url), text: async () => '' });
  try {
    await ta('bancos: confere cada candidata contra a notícia; reprovada não volta; aprovada é baixada inteira', async () => {
      ft.BANCOS.openverse = async () => [
        { id: 'openverse:praia', tipo: 'foto', url: 'https://x/praia.jpg', miniatura: 'https://x/praia-p.jpg', credito: 'A / CC BY 2.0' },
        { id: 'openverse:fogo', tipo: 'foto', url: 'https://x/fogo.jpg', miniatura: 'https://x/fogo-p.jpg', credito: 'B / CC0' }];
      const vistos = [];
      const conferir = async (arquivo, cand) => { vistos.push(fs.readFileSync(arquivo, 'utf8')); return { aprovada: cand.id !== 'openverse:praia', problemas: ['praia em notícia de queimada'], conferida: true }; };
      const evitar = new Set();
      const f = await ft.buscarImagem({ termo: 'amazon rainforest fire', destino: path.join(pasta, 'a.jpg'), evitar, banco: 'openverse', conferir });
      assert.deepStrictEqual(vistos, ['img:https://x/praia-p.jpg', 'img:https://x/fogo-p.jpg'], 'a conferência olha a miniatura');
      assert.strictEqual(fs.readFileSync(f.arquivo, 'utf8'), 'img:https://x/fogo.jpg', 'a aprovada é baixada inteira');
      assert.deepStrictEqual([f.credito, f.conferida, f.banco], ['B / CC0', true, 'openverse']);
      assert.ok(evitar.has('openverse:praia') && evitar.has('openverse:fogo'));
      // teto de conferências por imagem: sem conta sobrando, nem tenta
      assert.strictEqual(await ft.buscarImagem({ termo: 'x', destino: path.join(pasta, 'b.jpg'), banco: 'openverse', conferir, conta: { feitas: 6 }, maxConferencias: 6 }), null);
      // banco que precisa de chave (Pixabay) fica de fora sem ela
      const chave = process.env.PIXABAY_API_KEY; delete process.env.PIXABAY_API_KEY;
      assert.ok(!ft.bancoDisponivel('pixabay') && !ft.bancoDisponivel('video') && ft.bancoDisponivel('wikimedia'));
      if (chave) process.env.PIXABAY_API_KEY = chave;
    });
    await ta('imagem da cena: segue a ordem do config; tudo reprovado cai na IA conferida; cota esgotada pula a IA', async () => {
      ft.BANCOS.openverse = async () => [{ id: 'openverse:ruim', tipo: 'foto', url: 'https://x/r.jpg', miniatura: 'https://x/r.jpg', credito: 'R / CC0' }];
      ft.BANCOS.wikimedia = async () => [{ id: 'wikimedia:boa', tipo: 'foto', url: 'https://x/w.jpg', miniatura: 'https://x/w-p.jpg', credito: 'W / CC BY-SA 4.0' }];
      const p = pautaTeste();
      const cfgX = Object.assign({}, cfg, { ordem_imagens: ['openverse', 'wikimedia', 'ia'], conferir_imagens: true, conferencias_max: 99 });
      const salvo = { conferir: im.conferirImagem };
      im.CONFERENCIA.desligada = false; im.CONFERENCIA.semGemini = false; im.CONFERENCIA.feitas = 0;
      const pedidos = [];
      // a conferência de verdade é trocada por uma falsa que reprova tudo do Openverse
      const conferirCandidata = im.conferirCandidata;
      im.conferirCandidata = async (arq, ctx) => { pedidos.push(ctx); return { aprovada: !/r\.jpg/.test(fs.readFileSync(arq, 'utf8')), problemas: ['outro assunto'], conferida: true }; };
      try {
        const f = await pr.imagemDaCena(p, p.roteiro.cenas[2], 0, 'soccer stadium', path.join(pasta, 'c.jpg'), new Set(), cfgX);
        assert.strictEqual(f.banco, 'wikimedia');
        assert.strictEqual(pedidos[0].noticia.fato, p.noticias.find(n => n.n === p.roteiro.cenas[2].noticia).checagem.fato_central, 'compara com a notícia');
        assert.strictEqual(pedidos[0].descricao, 'soccer stadium');
        // 22/12/2026: conferência fora do ar → foto de banco que ninguém olhou não entra (nem baixa); com a conferência desligada no config, entra
        const falsa = im.conferirCandidata, ordemBancos = Object.assign({}, cfgX, { ordem_imagens: ['openverse', 'wikimedia'] });
        im.conferirCandidata = async () => ({ aprovada: true, problemas: [], conferida: false });
        const tentar = cf => pr.imagemDaCena(p, p.roteiro.cenas[2], 0, 'soccer stadium', path.join(pasta, 'n.jpg'), new Set(), cf);
        assert.strictEqual(await tentar(ordemBancos), null, 'sem conferir, fica de fora');
        assert.ok(await tentar(Object.assign({}, ordemBancos, { conferir_imagens: false })), 'só entra se a conferência foi desligada de propósito');
        im.conferirCandidata = falsa; im.CONFERENCIA.desligada = true;
        const antes = pedidos.length; assert.strictEqual(await tentar(ordemBancos), null); assert.strictEqual(pedidos.length, antes);
        // acervo por tema (28/12/2026): aprovado a olho, vale mesmo com a conferência fora do ar
        const tm = require('./temas'), buscar = tm.buscar; let recebeu;
        tm.buscar = async o => { recebeu = o; return { id: 'tema:x', arquivo: o.destino }; };
        try { assert.strictEqual((await tentar(Object.assign({}, cfgX, { ordem_imagens: ['openverse', 'temas'] }))).id, 'tema:x'); assert.ok(recebeu.conferir); } finally { tm.buscar = buscar; }
        const olhar = nota => tm.buscar({ cena: { tela: 'teste' }, noticia: {}, destino: path.join(pasta, 't.jpg'), evitar: new Set(), conferir: async () => nota,
          baixar: async () => true, temas: [{ tema: 't', palavras: ['teste'], imagens: [{ id: '1', url: 'u', credito: 'c' }] }] });
        assert.strictEqual((await olhar({ aprovada: true, conferida: false })).id, 'tema:1');
        assert.strictEqual(await olhar({ aprovada: false, problemas: ['outro país'] }), null, 'não combina com esta notícia: não entra');
        im.CONFERENCIA.desligada = false;
        // cota esgotada há pouco e nada nos bancos: não chama a Cloudflare, devolve null (a produção usa a foto genérica)
        ft.BANCOS.wikimedia = async () => [];
        const env = { a: process.env.CF_ACCOUNT_ID, t: process.env.CF_API_TOKEN };
        process.env.CF_ACCOUNT_ID = 'conta'; process.env.CF_API_TOKEN = 'tok';
        const estado = c.lerJson(im.ARQ_COTA, null);
        im.marcarCota(new Date().toISOString());
        try {
          assert.strictEqual(await pr.imagemDaCena(p, p.roteiro.cenas[2], 0, 'soccer stadium', path.join(pasta, 'd.jpg'), new Set(), cfgX), null);
          assert.strictEqual(im.USO.cota_esgotada, true);
        } finally {
          if (estado) c.salvarJson(im.ARQ_COTA, estado); else im.liberarCota();
          if (env.a === undefined) delete process.env.CF_ACCOUNT_ID; else process.env.CF_ACCOUNT_ID = env.a;
          if (env.t === undefined) delete process.env.CF_API_TOKEN; else process.env.CF_API_TOKEN = env.t;
        }
      } finally { im.conferirCandidata = conferirCandidata; im.conferirImagem = salvo.conferir; }
    });
    await ta('conferência: teto por vídeo; a IA recebe o tipo da imagem e a notícia', async () => {
      im.CONFERENCIA.desligada = false; im.CONFERENCIA.feitas = 0;
      let chamadas = 0;
      const conferir = async () => { chamadas++; return { aprovada: false, problemas: ['x'] }; };
      const cfgT = Object.assign({}, cfg, { conferir_imagens: true, conferencias_max: 2 });
      for (let i = 0; i < 4; i++) await im.conferirCandidata('x.jpg', {}, { cfg: cfgT, conferir });
      assert.strictEqual(chamadas, 2, 'depois do teto, passa sem conferir');
      assert.deepStrictEqual(await im.conferirCandidata('x.jpg', {}, { cfg: cfgT, conferir }), { aprovada: true, problemas: [], conferida: false });
      im.CONFERENCIA.feitas = 0;
      const txt = im.pedidoConferencia({ tipo: 'video', descricao: 'forest fire', noticia: { manchete: 'Amazônia tem pior novembro', fato: '21 mil focos.', editoria: 'Brasil' } });
      assert.ok(txt.includes('QUADRO de amostra de um VÍDEO') && txt.includes('NOTÍCIA: Amazônia tem pior novembro — 21 mil focos.') && txt.includes('BUSCA USADA: forest fire'));
      assert.ok(im.pedidoConferencia('a goat').includes('imagem GERADA POR IA') && im.pedidoConferencia('a goat').includes('DESCRIÇÃO PEDIDA: a goat'));
      const P = require('./prompts');
      assert.ok(/Copacabana/.test(P.CONFERE_IMAGEM) && /anatomia/.test(P.CONFERE_IMAGEM), 'o prompt cita os erros reais e mantém a anatomia');
    });
  } finally {
    c.buscar = buscarDeVerdade; ft.BANCOS.openverse = openverseDeVerdade; ft.BANCOS.wikimedia = wikiDeVerdade;
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

// Quadro 0 e contador (12/12/2026, [motor]): abre as cenas de verdade no Chrome e confere quadro a quadro.
// Sem internet; precisa do Chrome do servidor (o GitHub já tem). Sem Chrome, avisa e pula.
async function testesQuadroZero() {
  let nav;
  try { nav = await v.abrirNavegador(); } catch (e) { console.log('⏭️  quadro 0: pulado (' + e.message + ')'); return; }
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-q0-'));
  try {
    const pag = await nav.newPage({ viewport: { width: v.LARGURA, height: v.ALTURA } });
    const abrir = async (cena, nome) => {
      const arq = path.join(pasta, nome + '.html');
      fs.writeFileSync(arq, v.htmlAnimado(cena));
      await pag.goto('file://' + arq);
      await pag.waitForFunction(() => document.body.dataset.pronto === '1', null, { timeout: 20000 });
    };
    const ler = t => pag.evaluate(t => { window.setT(t); const op = el => el ? +getComputedStyle(el).opacity : null;
      const d = document.querySelector('.destaque');
      return { destaque: d ? d.textContent : null, opDestaque: op(d), opEtiqueta: op(document.querySelector('.etiqueta')),
        opPalavras: [...document.querySelectorAll('.manchete .w')].map(op), bolha: (document.querySelector('#gfv') || {}).textContent }; }, t);
    const leg = [{ inicio: 0, fim: 4, palavras: [{ p: 'Juros', inicio: 0, fim: 1 }, { p: 'sobem', inicio: 1, fim: 4 }] }];
    for (const cartao of [null, { icone: 'moeda' }]) {
      n++;
      await abrir({ tipo: 'gancho', duracao: 4, legendas: leg, fotos: [],
        dados: { tela: cartao ? 'Gasto com juros chega a *R$ 1.741*' : 'Gasto com juros bate *recorde*', destaque: 'R$ 1.741', serie: 'Giro da manhã', editoria: 'economia', cartao } }, 'abre');
      const q0 = await ler(0);
      assert.ok(q0.opEtiqueta === 1 && q0.opDestaque === 1 && q0.opPalavras.length && q0.opPalavras.every(o => o === 1), 'quadro 0 com selo, título e número: ' + JSON.stringify(q0));
      for (let t = 0; t <= 1.0001; t += 1 / 24) assert.strictEqual((await ler(t)).destaque, 'R$ 1.741', 'número diferente do real em ' + t.toFixed(2) + ' s');
      console.log('✅ quadro 0: a abertura' + (cartao ? ' em cartão' : ' com foto') + ' já mostra selo, título e o número real em todo o 1º segundo');
    }
    n++;
    const pontos = [{ data: '01/09/2026', v: 5.1 }, { data: '01/10/2026', v: 5.3 }, { data: '01/11/2026', v: 5.6 }];
    await abrir({ tipo: 'gancho', duracao: 4, legendas: leg, fotos: [],
      dados: { tela: 'Dólar sobe', editoria: 'economia', destaque: 'R$ 5,60', grafico: { rotulo: 'Dólar', prefixo: 'R$ ', casas: 2, pontos } } }, 'graf');
    assert.strictEqual((await ler(0)).bolha, 'R$ 5,60', 'gráfico da abertura já mostra o último valor no quadro 0');
    console.log('✅ quadro 0: o gráfico da abertura já nasce desenhado, com o último valor');
    n++;
    await abrir({ tipo: 'cena', duracao: 4, legendas: leg, fotos: [], dados: { tela: 'Juros sobem', destaque: 'R$ 7 bi', editoria: 'economia', indice: 1, total: 3 } }, 'cena');
    assert.strictEqual((await ler(0)).opDestaque, 0, 'as notícias continuam com a entrada animada');
    for (let t = 0; t <= 4; t += 1 / 24) {
      const q = await ler(t);
      if (q.opDestaque > 0) assert.strictEqual(q.destaque, 'R$ 7 bi', 'número diferente do real em ' + t.toFixed(2) + ' s');
    }
    console.log('✅ contador [motor]: nas notícias o número entra animado, mas sempre com o valor real (sem contagem)');
    n++;
    const serie = [5.71, 5.55, 5.43, 5.38, 5.12, 5.6], reais = new Set();
    await abrir({ tipo: 'cena', duracao: 6, legendas: leg, fotos: [], dados: { tela: 'Dólar sobe', editoria: 'economia', destaque: 'R$ 5,60', indice: 2, total: 3,
      grafico: { rotulo: 'Dólar', prefixo: 'R$ ', casas: 2, pontos: serie.map((x, i) => ({ data: '01/0' + (i + 4) + '/2026', v: x })) } } }, 'graf2');
    const valido = new Set(serie.map(x => 'R$ ' + x.toFixed(2).replace('.', ',')));
    for (let t = 0; t <= 6; t += 1 / 24) {
      const b = (await ler(t)).bolha;
      if (b) { assert.ok(valido.has(b), 'bolha do gráfico com valor que não está na série: ' + b + ' em ' + t.toFixed(2) + ' s'); reais.add(b); }
    }
    assert.ok(reais.size >= 3 && reais.has('R$ 5,60'), 'a bolha percorre a série e termina no último valor');
    console.log('✅ contador [motor]: a bolha do gráfico só mostra valores reais da série, e termina no último');
  } finally { await nav.close(); fs.rmSync(pasta, { recursive: true, force: true }); }
}

// Área segura (12/12/2026, [motor]): abre cada tipo de tela no Chrome, com textos compridos, e confere a cada meio
// segundo que todo texto importante visível fica dentro de visual.AREA_SEGURA (fora da interface das redes).
async function testesAreaSegura() {
  let nav;
  try { nav = await v.abrirNavegador(); } catch (e) { console.log('⏭️  área segura: pulado (' + e.message + ')'); return; }
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-seg-'));
  const S = v.AREA_SEGURA;
  const TEXTOS = ['.etiqueta', '.destaque', '.manchete > div', '.fonte', '#legt', '.legenda > div', '.contexto', '.icone', '.gf-rot', '.gf-bolha',
    '.gf .grm', '#segue', '#sub', '.mp-uf', '.mp-cid', '.foto .credito b', '.foto .credito span', '.credito-ia', '.chamada', '#chb'];
  try {
    const pag = await nav.newPage({ viewport: { width: v.LARGURA, height: v.ALTURA } });
    const foraDaArea = () => pag.evaluate(({ TEXTOS, S }) => {
      const ruins = [];
      for (const sel of TEXTOS) for (const el of document.querySelectorAll(sel)) {
        let op = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const a = e.getAttribute('opacity'); op *= +getComputedStyle(e).opacity * (a != null ? +a : 1); }
        const r = el.getBoundingClientRect();
        if (op < .05 || r.width < 1 || r.height < 1) continue;
        if (r.top < S.topo - 1 || r.bottom > S.base + 1 || r.left < S.esquerda - 1 || r.right > S.direita + 1)
          ruins.push(sel + ' [' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(', ') + ']');
      }
      return ruins;
    }, { TEXTOS, S });
    const abrir = async (html, nome) => {
      const arq = path.join(pasta, nome + '.html'); fs.writeFileSync(arq, html);
      await pag.goto('file://' + arq);
      await pag.waitForFunction(() => document.body.dataset.pronto === '1', null, { timeout: 20000 });
    };
    const an = require('./animacao'), of = require('./dados_oficiais');
    const fala = 'Segundo o governo, a medida começa a valer na semana que vem em Mato Grosso do Sul e em São José dos Pinhais para todos os trabalhadores';
    const leg = [{ inicio: 0, fim: 6, palavras: an.palavrasComTempo(fala, 0, 6) }];
    const tela = 'Governo anuncia corte *bilionário* no orçamento de 2027 e reação imediata do mercado financeiro';   // sem o número: o selo aparece
    const base = { tela, editoria: 'economia', destaque: 'R$ 1,2 trilhão', fonte: 'g1 · Folha de S.Paulo · Agência Brasil', indice: 2, total: 5, rotulo: 'sex., 12/12 · manhã', serie: 'Resumo do dia' };
    const foto = path.join(pasta, 'f.jpg');
    // a foto de mentira sai do próprio navegador: o FFmpeg só existe na máquina que monta o vídeo (22/12/2026: parou o robô inteiro)
    await pag.setContent('<body style="margin:0;background:#888"></body>');
    await pag.screenshot({ path: foto, type: 'jpeg' });
    const q = (x0, y0, x1, y1, cod) => ({ properties: { codarea: cod }, geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] } });
    const geo = of.geometriaDoMapa({ features: [q(-74, -34, -50, 5, '11'), q(-58, -24, -51, -17, '50')] }, { features: [q(-52, -21, -51.6, -20.6, '5003702')] }, 50, 5003702);
    const pontos = Array.from({ length: 30 }, (_, i) => ({ data: String(i % 28 + 1).padStart(2, '0') + '/' + String(i % 12 + 1).padStart(2, '0') + '/2026', v: 5 + Math.sin(i) / 3 }));
    const casos = [
      ['abertura com foto', 'gancho', base, [{ arquivo: foto, credito: 'Pixabay/usuario', inicio: 0, fim: 6 }]],
      ['notícia com foto', 'cena', base, [{ arquivo: foto, credito: 'Pixabay/usuario', inicio: 0, fim: 6 }]],
      ['notícia em cartão', 'cena', { ...base, contexto: 'o maior bloqueio desde que a regra fiscal começou a valer', cartao: { icone: 'moeda' } }, []],
      ['abertura em cartão', 'gancho', { ...base, contexto: 'o maior bloqueio desde 2016', cartao: { icone: 'moeda' } }, []],
      ['notícia com gráfico', 'cena', { ...base, destaque: 'R$ 5,20', grafico: { rotulo: 'Dólar · PTAX de venda', prefixo: 'R$ ', casas: 2, pontos } }, []],
      ['notícia com mapa', 'cena', { ...base, mapa: { geo, nome_uf: 'Mato Grosso do Sul', nome_cidade: 'Três Lagoas', sigla: 'MS' } }, []],
      ['fechamento', 'fechamento', { tela: 'Siga o *Giro 60*', rotulo: 'às 07h30 e às 18h30' }, []],
      ['última notícia com a chamada da tela final', 'cena', { ...base, botao: 'SEGUE O CANAL' }, [{ arquivo: foto, credito: 'x', ia: true, inicio: 0, fim: 6 }],
        { inicio: 2, tela: 'Manda pra quem *recebeu* essa história' }],
    ];
    for (const [nome, tipo, dados, fotos, chamada] of casos) {
      n++;
      await abrir(v.htmlAnimado({ tipo, duracao: 6, legendas: leg, fotos, dados, chamada }), 'a' + n);
      for (let t = 0; t <= 6; t += 0.5) {
        await pag.evaluate(t => window.setT(t), t);
        const ruins = await foraDaArea();
        assert.deepStrictEqual(ruins, [], nome + ' em ' + t + ' s: texto fora da área segura: ' + ruins.join('; '));
      }
      console.log('✅ área segura [motor]: ' + nome + ' (vídeo animado) — todo texto dentro, quadro a quadro');
    }
    for (const [nome, tipo, dados] of [['tela parada com foto', 'cena', { ...base, imagem: foto, credito: 'Pixabay', legenda: fala }],
      ['tela parada em cartão', 'cena', { ...base, contexto: 'o maior bloqueio', cartao: { icone: 'moeda' }, legenda: fala }],
      ['tela parada do fechamento', 'fechamento', { legenda: fala, rotulo: 'às 07h30' }],
      ['tela parada da última notícia com a chamada', 'cena', { ...base, imagem: foto, legenda: fala, chamada: 'Amanhã cedo tem *mais*', botao: 'SEGUE O CANAL' }]]) {
      n++;
      await abrir(v.htmlTela(tipo, dados), 'p' + n);
      { const r = await foraDaArea(); assert.deepStrictEqual(r, [], nome + ': texto fora da área segura: ' + r.join('; ')); }
      console.log('✅ área segura [motor]: ' + nome + ' (plano B) — todo texto dentro');
    }
  } finally { await nav.close(); fs.rmSync(pasta, { recursive: true, force: true }); }
}

// ------------------------------------------------------------------ 🧯 estoque de reserva (22/12/2026: robo/reserva.js e robo/atemporal.js)
async function testesReserva() {
  const rsv = require('./reserva'), at = require('./atemporal'), P = require('./prompts'), pd = require('./producao'), pt = require('./pautas'), s = require('./servicos');
  const cfg = c.lerConfig(), t = (n, f) => { f(); console.log('✅ reserva: ' + n); }, ta = async (n, f) => { await f(); console.log('✅ reserva: ' + n); };
  const cfgA = r.cfgDoFormato(cfg, { formato: 'atemporal' });
  const SLOT = '2026-12-22T10:30:00.000Z', agora = new Date('2026-12-22T12:05:00.000Z');
  const nova = (id, x = {}) => Object.assign({ id, reserva: true, categoria: 'atemporal', status: 'video_aprovado', video: { duracao: 40 }, criada_em: '2026-12-20T10:00:00Z',
    vence_em: '2027-02-01T10:00:00Z', edicao: { nome: 'reserva', texto: 'reserva', publicar_em: null, formato: 'atemporal' }, roteiro: { titulo: 'O tema', cenas: [] }, historico: [] }, x);
  const velha = nova('G261219-9', { criada_em: '2026-12-19T10:00:00Z' });
  const giro = x => Object.assign({ id: 'G261222-1', status: 'aprovada', edicao: { publicar_em: SLOT } }, x);

  t('horário vazio usa a mais antiga; publicado, agendado ou fora da janela não usa', () => {
    const plano = (pautas, quando = agora) => rsv.plano(cfg, pautas, quando);
    assert.deepStrictEqual(plano([nova('G261220-9'), velha]).map(x => [x.slot, x.pauta.id]), [[SLOT, 'G261219-9']]);
    assert.strictEqual(plano([velha, giro({ redes: { instagram: { quando: SLOT } } })]).length, 0, 'já saiu');
    assert.strictEqual(plano([velha, giro({ agendado: agora.toISOString() })]).length, 0, 'está agendado');
    assert.strictEqual(plano([velha, giro()]).length, 1, 'pauta parada sem vídeo não cobre o horário');
    assert.strictEqual(plano([velha], new Date(Date.parse(SLOT) + 30 * 60000)).length, 0, 'cedo demais: a notícia ainda pode sair');
    assert.strictEqual(plano([velha], new Date(Date.parse(SLOT) + 5 * 3600000)).length, 0, 'tarde demais');
    assert.deepStrictEqual(plano([]), [{ slot: SLOT, pauta: null }], 'estoque vazio só fica no log');
    assert.strictEqual(plano([nova('x', { vence_em: '2026-12-21T00:00:00Z' })])[0].pauta, null, 'vencida não sai');
    assert.strictEqual(rsv.plano(Object.assign({}, cfg, { reserva: { ativo: false } }), [velha], agora).length, 0);
  });
  t('só os horários do giro contam, e o despertador é aceito pela Cloudflare', () => {
    assert.strictEqual(rsv.horarios(cfg, agora).length, 2);
    const d = rsv.despertadores(cfg, new Date('2026-12-22T06:00:00Z'));
    assert.ok(d.length >= 1 && d.every(x => /^G\d{6}-\d+$/.test(x.id)), JSON.stringify(d));
  });
  t('estoque completo não pede mais; em produção também conta; usada vira post normal', () => {
    assert.strictEqual(rsv.faltaReserva(cfg, [1, 2].map(i => nova('a' + i)), agora), true);
    assert.strictEqual(rsv.faltaReserva(cfg, [1, 2, 3].map(i => nova('a' + i, { status: 'aprovada', video: null })), agora), false);
    const p = rsv.usar(nova('a'), SLOT, agora);
    assert.ok(!p.reserva && p.agendado === agora.toISOString() && p.edicao.publicar_em === SLOT && p.edicao.formato === 'atemporal');
    assert.strictEqual(rsv.plano(cfg, [p, velha], agora).length, 0, 'a mesma falha não gasta duas reservas');
  });
  t('na produção a reserva fica por último, e o editor nunca a agenda sozinho', () => {
    const base = { status: 'aprovada', video: null, vence_em: '2027-02-01T10:00:00Z' };
    const fila = pd.filaDeProducao([nova('R', Object.assign({ aprovada_em: '2026-12-20T00:00:00Z' }, base)), Object.assign({ id: 'N', aprovada_em: '2026-12-22T00:00:00Z' }, base)], agora);
    assert.deepStrictEqual(fila.map(p => p.id), ['N', 'R']);
    assert.strictEqual(k.planoDoRevisor(nova('R', { revisor_agendar: agora.toISOString() }), cfg, agora), null);
  });
  t('temas: nunca usados primeiro; barrado espera 30 dias e usado 120', () => {
    const T = [{ tema: 'a' }, { tema: 'b' }, { tema: 'c' }], reg = (tema, data, resultado) => ({ tema, data, resultado });
    const ids = regs => at.escolherTemas(T, regs, agora).map(x => x.tema).join('');
    assert.strictEqual(ids([]), 'abc');
    assert.strictEqual(ids([reg('a', '2026-12-10T00:00:00Z', 'barrada')]), 'bc');
    assert.strictEqual(ids([reg('a', '2026-11-10T00:00:00Z', 'barrada'), reg('b', '2026-11-10T00:00:00Z', 'aprovada')]), 'ca');
    const todos = at.lerTemas();
    assert.ok(todos.length >= 20 && new Set(todos.map(x => x.tema)).size === todos.length);
    for (const x of todos) assert.ok(x.tema && x.busca && cfg.editorias.includes(x.editoria), 'tema com problema: ' + JSON.stringify(x));
  });

  const cenaIA = i => ({ fala: 'Esta é a parte de número ' + ['um', 'dois', 'três', 'quatro', 'cinco'][i] + ', com uma informação nova sobre o tema que todo mundo entende bem.',
    tela: 'Parte *nova*', destaque: 'Regra', contexto: 'o que ela diz', imagens: ['old book'], imagem_ia: 'an old book on a table' });
  const doIA = () => ({ gancho_fala: 'Quase ninguém sabe disso.', gancho_tela: 'A *origem*', partes: [0, 1, 2, 3, 4].map(cenaIA), titulo: 'O tema', descricao: 'Sobre o tema.', pergunta: 'Sabia?', hashtags: ['tema'] });
  const noticias = [{ n: 1, manchete: 'O tema?', assunto: 'O tema?', editoria: cfg.editorias[0], fato: 'x', checagem: { afirmacoes: [] }, fontes: [{ titulo: 'x', trecho: 'y', dominio: 'a.com', url: 'https://a.com' }] }];
  t('roteiro: 4 partes do mesmo tema, com nome próprio e despedida sem dia nem horário', () => {
    const k2 = at.arrumarAtemporal(doIA(), noticias, cfgA);
    assert.strictEqual(k2.cenas.length, 4); assert.strictEqual(k2.serie, 'Giro explica'); assert.ok(k2.cenas.every(x => x.noticia === 1));
    assert.strictEqual(k2.fechamento_fala || k2.fechamento, r.SERIES.atemporal.fala);
    assert.deepStrictEqual(r.travas(k2, noticias, cfgA).filter(a => /notícia\(s\)|não diz de qual|proibida/.test(a)), []);
    assert.strictEqual(v.cartaoDaCena(cfgA, Object.assign({}, k2.cenas[0], { editoria: 'economia' })), null, 'no estoque, a parte tem foto');
    k2.cenas[2].destaque = 'mil novecentos e cinquenta e q';
    assert.ok(r.travas(k2, noticias, cfgA).some(a => /cena 3: número por extenso/.test(a)), 'destaque por extenso (visto em V261222-2)');
    // caso real V261222-4: o roubo foi "meses antes da Copa"; "meses depois do roubo" ninguém disse
    const F = [Object.assign({}, noticias[0], { checagem: { afirmacoes: [{ status: 'CONFIRMADO', texto: 'O troféu foi roubado meses antes do início da Copa de 1966.' }] } })];
    const tempo = fala => r.travas(Object.assign({}, k2, { cenas: [Object.assign({}, k2.cenas[0], { fala })] }), F, cfgA).filter(a => /não aparece nas matérias: tire/.test(a)).length;
    assert.strictEqual(tempo('Meses depois, um cão chamado Pickles achou a taça.'), 1);
    assert.strictEqual(tempo('A taça sumiu meses antes da Copa.'), 0); assert.strictEqual(tempo('Reunião a cada quarenta e cinco dias.'), 0);
    k2.cenas[2].destaque = 'mil dias'; assert.ok(!r.travas(k2, noticias, cfgA).some(a => /por extenso/.test(a)));
    k2.cenas[1].fala += ' Isso mudou este ano.';
    assert.ok(r.travas(k2, noticias, cfgA).some(a => /palavra proibida \(envelhece/.test(a)));
    assert.ok(!r.travas(k2, noticias, cfg).some(a => /envelhece/.test(a)), 'no giro normal "este ano" pode');
    const leg = r.legendaRede({ id: 'x', categoria: 'atemporal', roteiro: k2, noticias });
    assert.ok(/Neste vídeo/.test(leg) && !/Neste giro|Cada notícia/.test(leg), leg);
  });
  t('o que envelhece é barrado; data histórica não', () => {
    for (const x of ['Hoje a taxa é outra', 'neste mês', 'em 2026', 'dois mil e vinte e seis', 'no ano passado', 'na semana que vem']) assert.ok(r.oQueEnvelhece([x]).length, x);
    for (const x of ['em mil novecentos e setenta', 'em 1970', 'quarenta e cinco dias', 'todo ano', 'esta regra vale para todos']) assert.deepStrictEqual(r.oQueEnvelhece([x]), [], x);
  });
  t('a checagem do estoque só perde a exigência de ser recente', () => {
    assert.ok(P.CHECAGEM.includes('e é de fato recente') && !P.CHECAGEM_ATEMPORAL.includes('e é de fato recente') && P.CHECAGEM_ATEMPORAL.includes('continua valendo'));
    assert.strictEqual(cfg.atemporal, undefined, 'o giro normal não muda');
    assert.strictEqual(r.cfgDoFormato(cfg, { edicao: { nome: 'x' } }).atemporal, undefined);
  });
  await ta('busca do estoque sem limite de data; a do giro continua só com notícia recente', async () => {
    const antes = c.buscar, chave = process.env.TAVILY_API_KEY, corpos = []; process.env.TAVILY_API_KEY = 'x';
    c.buscar = async (u, o) => { corpos.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ results: [] }), text: async () => '{}' }; };
    try { await s.pesquisar('selic', cfgA); await s.pesquisar('selic', cfg); }
    finally { c.buscar = antes; if (chave === undefined) delete process.env.TAVILY_API_KEY; else process.env.TAVILY_API_KEY = chave; }
    assert.ok(corpos[0].topic === 'general' && !corpos[0].days && !corpos[0].start_date);
    assert.ok(corpos[1].topic === 'news' && (corpos[1].days || corpos[1].start_date));
  });
  await ta('escrever usa o formato do estoque (também quando o editor manda refazer)', async () => {
    const antes = s.gemini; let sistema = '';
    s.gemini = async (_c, sis) => { sistema = sis; return doIA(); };
    try { const k2 = await pt.escrever(cfg, noticias, { nome: 'reserva', publicar_em: null, formato: 'atemporal' }); assert.strictEqual(k2.cenas.length, 4); }
    finally { s.gemini = antes; }
    assert.ok(sistema === P.ROTEIRO_ATEMPORAL.replace(/\{MIN\}/g, 35).replace(/\{MAX\}/g, 75) && !/\{M/.test(sistema));
  });
  await ta('cliques: cobre o horário uma vez só, avisa e marca o despertador', async () => {
    const avisos = [], salvas = [], marcados = [], m = { pautas: [velha, nova('G261220-9')], salvar: p => salvas.push(p.id), avisar: async x => avisos.push(x), buffer: async () => {}, marcar: async id => marcados.push(id) };
    await k.cobrirHorarios(cfg, agora, m); await k.cobrirHorarios(cfg, agora, m);
    assert.deepStrictEqual(salvas, ['G261219-9']); assert.ok(avisos.length === 1 && /sobraram: 1/.test(avisos[0]) && marcados.length);
  });
}

// ------------------------------------------------------------------ estilos visuais (24/12/2026)
{
  const est = require('./estilos'), assertE = require('assert');
  const cfgE = { estilos: { ativo: true, lista: ['natural', 'jornal', 'cordel', 'pixel', 'papel3d'], folga_papel3d_min: 90 } };
  t('estilos: o rodízio só repete depois de passar por todos', () => {
    const lista = ['a', 'b', 'c', 'd'], usados = [];
    for (let i = 0; i < 8; i++) { const e = est.rodizio(lista, usados, 'P' + i); assertE.ok(!usados.slice(0, 3).includes(e), e + ' repetiu cedo'); usados.unshift(e); }
    assertE.strictEqual(new Set(usados.slice(0, 4)).size, 4);
  });
  t('estilos: notícia triste só leva estilo sóbrio, e desligado é sempre natural', () => {
    for (let i = 0; i < 20; i++) assertE.ok(['natural', 'jornal'].includes(est.escolher(cfgE, { id: 'P' + i, texto: 'Acidente deixa dois mortos na estrada' })));
    for (let i = 0; i < 20; i++) assertE.strictEqual(est.escolher({ estilos: { ativo: false, lista: ['pixel'] } }, { id: 'P' + i, texto: 'x' }), 'natural');
  });
  t('estilos: assunto sério (violência, crime, doença, preconceito, desaparecimento, demissão em massa, fome) só leva estilo sóbrio', () => {
    for (const x of ['Homem é baleado no Rio', 'Tiroteio deixa feridos', 'Violência contra a mulher cresce', 'Casos de câncer aumentam', 'Jogador sofre racismo', 'Criança desaparecida', 'Agressão em escola',
      'Empresa demite mil pessoas', 'Fome avança no país', 'Epidemia de dengue', 'Prisão por tráfico', 'Ex-prefeito é preso em Goiás', 'Jovem morre em acidente']) {
      assertE.ok(est.assuntoSerio(x), 'escapou: ' + x);
      for (let i = 0; i < 10; i++) assertE.ok(['natural', 'jornal'].includes(est.escolher({ estilos: { ativo: true, lista: ['bonecos', 'natural', 'quadrinho', 'jornal', 'palco'] } }, { id: 'P' + i, texto: x })));
    }
    for (const x of ['O goleiro cobra o tiro de meta', 'As cabras são presas fáceis para o leão', 'Técnico demitido após a derrota', 'Plantas utilizam a luz', 'O gasto do Senado subiu', 'Remédio para prisão de ventre', ''])
      assertE.ok(!est.assuntoSerio(x), 'barrou à toa: ' + x);
  });
  t('estilos: foto de agência de notícias nunca é redesenhada', () => {
    assertE.strictEqual(est.podeAdaptar({ banco: 'agencias' }), false);
    assertE.strictEqual(est.podeAdaptar({ banco: 'wikimedia' }), true);
    assertE.strictEqual(est.podeAdaptar(null), false);
  });
  t('estilos: o cenário do papel 3D sai do assunto e o crédito avisa que a imagem foi adaptada', () => {
    const { cenarioDe } = require('fabrica/robos/papel3d/papel3d');
    assertE.strictEqual(cenarioDe('Flamengo vence no estádio'), 'estadio');
    assertE.strictEqual(cenarioDe('Dólar cai e juros sobem'), 'dinheiro');
    assertE.strictEqual(cenarioDe('Salário mínimo sobe em janeiro'), 'dinheiro');   // já caiu no mar: "salá" + "rio"
    assertE.strictEqual(cenarioDe('Navio encalha na praia'), 'mar');
    assertE.ok(/imagem adaptada/.test(est.creditoModificado('Autor / CC BY 4.0')));
    assertE.ok(!est.creditoModificado(''));
  });
  t('estilos: a capa do vídeo já começa com a imagem pronta', () => {
    assertE.strictEqual(est.inicioDaSequencia('gancho', { laco: 12, quadros_fps: 12 }, 0), -1);
    assertE.strictEqual(est.inicioDaSequencia('cena', { laco: 12, quadros_fps: 12 }, 3), 3);
  });
}

// ------------------------------------------------------------------ cenas criadas pela fala (24/12/2026): bonecos, palco e peças 3D
{
  const d = require('fabrica/robos/encena/diretor'), est = require('./estilos'), assertC = require('assert');
  const ITENS = [{ fala: 'O salário mínimo sobe para 1.743 reais em janeiro.', tela: 'Salário *sobe*' }, { fala: 'O Flamengo venceu o Santos por 3 a 2 no estádio.', tela: 'Virada' }];
  t('cenas: texto na tela só se estiver no roteiro, e com o acento do roteiro', () => {
    assertC.strictEqual(d.textoDito('SALARIO', ITENS[0], 12), 'Salário'); assertC.strictEqual(d.textoDito('1.743', ITENS[0], 12), '1.743');
    assertC.strictEqual(d.textoDito('salário dobra', ITENS[0], 20), ''); assertC.strictEqual(d.conferirBonecos({ lugar: 'rua', placa: 'GOLPE' }, ITENS[0]).placa, '');
  });
  t('cenas: placar só com times e resultado ditos na fala, na ordem certa', () => {
    const r = d.conferirPecas({ peca: 'placar', lado_a: 'Santos', lado_b: 'Flamengo' }, ITENS[1]);
    assertC.deepStrictEqual([r.casa, r.fora, r.gols[0]], ['FLAMENGO', 'SANTOS', [0, 3, 2]]);
    assertC.strictEqual(d.conferirPecas({ peca: 'placar', lado_a: 'Santos', lado_b: 'Flamengo' }, { fala: 'Ontem o Flamengo perdeu do Santos por 3 a 2.', tela: 'Derrota' }).peca, 'painel');
    assertC.strictEqual(d.conferirPecas({ peca: 'placar', lado_a: 'salário', lado_b: 'janeiro' }, ITENS[0]).peca, 'painel');
  });
  t('cenas: a balança fica equilibrada no canal que não toma partido', () => {
    const it = { fala: 'Você reclama ou aguenta?', tela: '' }, r = { peca: 'balanca', lado_a: 'reclama', lado_b: 'aguenta', pesa: 'a' };
    assertC.strictEqual(d.conferirPecas(r, it, { neutro: true }).pesos, 3); assertC.deepStrictEqual(d.conferirPecas(r, it).pesos, [4, 2]);
  });
  t('cenas: tudo que o diretor pode pedir existe no desenho, e as figuras existem', () => {
    const src = fs.readFileSync(require.resolve('fabrica/robos/encena/bonecos.js'), 'utf8'), palco = fs.readFileSync(require.resolve('fabrica/robos/encena/palco.js'), 'utf8'), kit = fs.readFileSync(require.resolve('fabrica/robos/encena/pecas3d.js'), 'utf8');
    d.LUGARES.concat(d.PAPEIS, d.ACOES, d.HUMORES).forEach(x => assertC.ok(new RegExp('\\b' + x + ':').test(src), x));
    d.CENARIOS.forEach(x => assertC.ok(new RegExp('\\b' + x + ':').test(palco), x)); d.PECAS.forEach(x => assertC.ok(kit.includes('CENAS.' + x + ' ='), x));
    const lugares = src.slice(src.indexOf('const LUGARES')), pecas = [...lugares.matchAll(/tem: \[([^\]]+)\]/g)].flatMap(m => m[1].replace(/'/g, '').split(', ')); pecas.forEach(x => assertC.ok(new RegExp('\\b' + x + '\\(G\\)').test(src), x));
    d.PISTAS.concat([[0, 'rua', 'dia', 'pessoa', 'speech-balloon'], [0, 'rua', 'dia', 'pessoa', 'eyes'], [0, 'rua', 'dia', 'pessoa', 'megaphone'], [0, 'rua', 'dia', 'pessoa', 'newspaper']]).forEach(x => {   // a reserva só pode usar o que existe
      assertC.ok(d.LUGARES.includes(x[1]) && d.CENARIOS.includes(x[2]) && d.PAPEIS.includes(x[3]), String(x)); assertC.strictEqual(d.acharFigura(x[4]), x[4]); });
    ['', 'oi', 'a burocracia quer controlar a sua tela'].forEach(fala => assertC.ok(d.conferirPalco(null, { fala, tela: '' }, 7).elementos.length, fala));
    ['money-bag', 'soccer-ball', 'octopus', 'red-heart'].forEach(x => assertC.strictEqual(d.acharFigura(x), x)); assertC.strictEqual(d.acharFigura('constructor'), '');
  });
  t('cenas: o cartão de texto vira cena só nos estilos que criam; se falhar, o cartão volta', () => {
    const pasta = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cartao-')), novo = () => [[{ arquivo: 'a.jpg' }], [], [], []], cs = () => [null, { icone: 'moeda' }, { desenho: 'tabela' }, null];
    let f = novo(), k = cs();
    assertC.deepStrictEqual(est.cartoesParaCena('jornal', f, k, () => 2, pasta), []); assertC.strictEqual(f[1].length, 0);
    const l = est.cartoesParaCena('palco', f, k, () => 2, pasta);   // o cartão de modelo e a notícia com gráfico, mapa ou placar ficam
    assertC.deepStrictEqual(l, [1]); assertC.deepStrictEqual(f.map(x => x.length), [1, 2, 0, 0]); assertC.notStrictEqual(f[1][0].arquivo, f[1][1].arquivo);
    est.fecharCartoes(l, 'natural', f, k); assertC.deepStrictEqual([f[1], k[1]], [[], { icone: 'moeda' }]);
    est.cartoesParaCena('palco', f, k, () => 1, pasta); est.fecharCartoes(l, 'palco', f, k); assertC.strictEqual(k[1], null); assertC.strictEqual(f[1].length, 1);
  });
  t('cenas: não entram em notícia triste nem quando o editor mandou refazer; a abertura começa do 1º quadro', () => {
    const cfg = { estilos: { ativo: true, lista: ['natural', 'bonecos', 'palco', 'pecas3d'] } };
    for (let i = 0; i < 12; i++) assertC.strictEqual(est.escolher(cfg, { id: 'T' + i, texto: 'Incêndio deixa dois mortos' }), 'natural');
    assertC.strictEqual(est.decidir(cfg, { id: 'P', estilo: 'bonecos', roteiro: {}, revisor_video: { refeitos: 1 } }, '/nao-existe'), 'natural');
    assertC.strictEqual(est.inicioDaSequencia('gancho', { laco: 60, inteira: true }, 0), 0);
  });
}
async function testeCenasSemIA() {
  const d = require('fabrica/robos/encena/diretor'), assertC = require('assert'), ITENS = [{ fala: 'O salário mínimo sobe para 1.743 reais em janeiro.', tela: 'Salário *sobe*' }, { fala: 'O Flamengo venceu o Santos por 3 a 2 no estádio.', tela: 'Virada' }];
    for (const ia of [null, async () => { throw new Error('fora do ar'); }, async () => ({ partes: [{ lugar: 'xis', pessoas: 'oi' }, null] })]) {
      const b = await d.receitas('bonecos', ITENS, { id: 'P1', ia }), p = await d.receitas('palco', ITENS, { id: 'P1', ia }), k = await d.receitas('pecas3d', ITENS, { id: 'P1', ia });
      assertC.deepStrictEqual(b.map(r => r.lugar), ['escritorio', 'estadio']); assertC.ok(b.every(r => r.pessoas.length + r.objetos.length));
      assertC.ok(p.every(r => r.elementos.length && r.elementos[0].entra === 'ja_esta')); assertC.notStrictEqual(p[0].elementos[0].peca, p[1].elementos[0].peca);
      assertC.ok(k.every(r => r.peca === 'painel' && r.linhas.every(l => l.length <= 9)));
    }
  n++; console.log('✅ cenas: sem IA (ou com a IA fora do ar) a cena sai das palavras da fala, e dois assuntos dão cenas diferentes');
}

// ------------------------------------------------------------------ vídeo longo em tela cheia (25/12/2026, robo/longo)
async function testeLongo() {
  const L = require('./longo/longo'), canal = require('./longo/canal'), R = require('./longo/palco-receita'), { dirigir, instrucao } = require('./longo/diretor'), sinc = require('./longo/sincronia');
  const pal = (s, i0, passo = 0.4) => s.split(' ').map((p, i) => ({ p, ini: i0 + i * passo, fim: i0 + i * passo + 0.35 }));
  const CENAS = [{ noticia: 7, editoria: 'x', capitulo: 'Um', tela: 'Um', destaque: '43 *mil*', fala: 'O governo publicou a regra nova na sexta-feira e ela vale para todo o país. A mudança começa em janeiro e segue até o fim do ano que vem.' },
    { noticia: 3, editoria: 'y', capitulo: 'Um título comprido que foi cortado no mei', tela: 'Dois', fala: 'O segundo assunto da semana foi a chuva forte.' }];
  const reg = { id: 'S1', semana: '19/12 a 25/12', noticias: [], roteiro: { titulo: 'Resumo', cenas: CENAS } };
  const falas = ['A semana começou assim.'].concat(CENAS.map(x => x.fala), ['Até domingo que vem.']);
  const blocos = falas.map((texto, i) => ({ tipo: !i ? 'gancho' : i > CENAS.length ? 'fechamento' : 'cena', cena: i - 1, texto, frases: [{ tela: 'Tela *' + i + '*' }] }));
  const horas = falas.map(f => pal(f, 0)), base = L.linhaDoTempo(blocos, horas.map(h => h[h.length - 1].fim + 0.2), horas, CENAS);
  base.forEach(x => { const cn = x.tipo === 'cena' ? CENAS[x.cena] : null; x.quadro = cn && canal.quadro(cn, reg, {}); x.ficha = canal.ficha(x.tipo, cn, reg, {}); x.papel = cn && cn.papel; x.noticia = cn && cn.noticia; });
  const linha = L.partirCenas(base), caps = L.capitulosDaLinha(linha, ['Um', 'Dois', 'Três']);
  // capítulos na ordem do roteiro; a fala comprida vira mais de uma cena; nenhum segundo se perde; placar e pergunta são do código
  assert.deepStrictEqual(caps.map(x => x.numero), [0, 1, 2, 0]);
  assert.ok(linha.length > base.length); assert.ok(Math.abs(linha.reduce((a, x) => a + x.dur, 0) - base.reduce((a, x) => a + x.dur, 0)) < 0.01);
  const ls = L.lotes(linha, 4); assert.deepStrictEqual([].concat(...ls).sort((a, b) => a - b), linha.map((x, i) => (x.quadro ? -1 : i)).filter(i => i >= 0));
  // o que o canal não usa é recusado pelo código e nem é oferecido à IA
  const conf = e => R.conferirReceita({ cenario: 'sala', elementos: [e] }, 'a lei foi aprovada', { humores: [], proibir: canal.PROIBIR });
  for (const e of [{ especial: 'selo', texto: 'bom' }, { especial: 'balao', texto: 'oi' }, { peca: 'monkey' }, { peca: 'clown-face' }, { peca: 'grinning-face' }]) assert.strictEqual(conf(e).receita.elementos.length, 0, JSON.stringify(e));
  assert.strictEqual(conf({ peca: 'classical-building' }).receita.elementos.length, 1);
  const sis = instrucao([], canal.REGRAS, canal.PROIBIR); assert.ok(sis.includes('REGRAS DESTE CANAL')); assert.ok(!/· selo|· balao|multidao \{|MASCOTE|tentaculos/.test(sis));
  assert.ok(R.temDesenhos() && R.svgDaFigura('judge').includes('<path'), 'os desenhos vêm no próprio repositório');
  // consertos do código: fundo que não é do assunto, objeto atrás do cartão, gente tombando e o "mil" esquecido no contador
  const cons = L.consertar({ cenario: 'laboratorio', elementos: [{ peca: 'busts-in-silhouette', x: 95, tam: 40, quantos: 1, acoes: [{ faz: 'tomba' }] }] }, 'o salário subiu', 0);
  assert.strictEqual(cons.cenario, 'quadro'); assert.ok(50 + (cons.elementos[0].x - 50) * 1.25 - 8 + 20 <= 93); assert.strictEqual(cons.elementos[0].acoes[0].faz, 'balanca');
  assert.strictEqual(L.consertar({ cenario: 'dia', elementos: [{ peca: 'airplane', x: 35, tam: 40, quantos: 1, acoes: [{ faz: 'tomba' }] }] }, 'voo cancelado', 0).elementos[0].acoes[0].faz, 'balanca');
  assert.strictEqual(R.grandeza(265, 'mais de duzentos e sessenta e cinco mil trabalhadores'), 'mil'); assert.strictEqual(R.grandeza(43, 'quarenta e três gols'), '');
  // direção sem internet + página pronta (sem cena em branco)
  const boa = { cenario: 'cidade', elementos: [{ id: 'a', peca: 'classical-building', x: 40, tam: 40 }], passagem: 'onda' }, d = await dirigir({ titulo: 'x', cenas: linha.map(x => ({ fala: x.fala, tela: x.tela })) }, { perguntar: async () => ({ cenas: linha.map(() => JSON.parse(JSON.stringify(boa))) }), humores: [], proibir: canal.PROIBIR });
  assert.strictEqual(d.relatorio.reserva.length, 0);
  const prontas = L.preparar(linha, d.receitas); assert.strictEqual(prontas.filter(x => x.novoCap).length, 2); assert.ok(prontas.every(x => !x.receita.mascote && x.legendas.length));
  assert.ok(L.html(prontas, caps).includes('PALCO.deitar()')); assert.strictEqual(L.cenaDaCapa(prontas).receita.elementos.length, 1);
  assert.strictEqual(sinc.encaixar(['um', 'dois.', 'três'], { ini: 0, fim: 2, pausas: [{ a: 1, b: 1.3 }] }).length, 3);
  assert.strictEqual(canal.ficha('cena', CENAS[0], reg, {}).numero, '43 mil'); assert.strictEqual(canal.tituloDoCapitulo(CENAS[1]), 'Dois', 'título cortado no meio não vai para a tela');
  n++; console.log('✅ vídeo longo em tela cheia: capítulos, cenas, regras do canal e página');
}

// 25/12/2026: melhorias que vêm da fábrica (conserto do vídeo, aprender com os números, cortes do resumo)
function testeMelhorias() {
  const rv = require('./revisor'), cfg0 = Object.assign({}, c.lerConfig(), { revisor: 'sozinho' });
  const pauta = refeitos => ({ id: 'X1', status: 'aprovada', roteiro: { cenas: [{ noticia: 1, fala: 'a', tela: 'b' }] }, noticias: [], revisor_video: { refeitos } });
  const res = refazer => ({ checagem: { problemas: [], avisos: refazer, refazer } });
  assert.strictEqual(rv.decidirVideo(pauta(0), res([]), cfg0).acao, 'aprovar');
  const d = rv.decidirVideo(pauta(0), res(['imagem parada por 9,0 s (a partir de 3,0 s)']), cfg0);
  assert.ok(d.acao === 'refazer' && /conserto não resolveu/.test(d.motivos[0]), 'defeito que ficou refaz o vídeo');
  assert.strictEqual(rv.decidirVideo(pauta(1), res(['imagem parada por 9,0 s (a partir de 3,0 s)']), cfg0).acao, 'aprovar', 'só refaz uma vez: depois publica com aviso');
  assert.strictEqual(typeof c.lerConfig().aprender, 'boolean');
  const texto = fs.readFileSync(path.join(__dirname, 'pautas.js'), 'utf8');
  for (const para of ['tema', 'abertura']) assert.ok(texto.includes("licoesDoRobo(c, '" + para + "'"), 'a IA recebe o que rendeu: ' + para);
  assert.strictEqual(typeof require('fabrica/robos/aprender').licoesDoRobo(c, 'tema', { log: () => {} }), 'string');
  assert.ok(Number(c.lerConfig().semana.cortes) >= 0 && require('fabrica/robos/cortes').fazer);
  n++; console.log('✅ melhorias: defeito que sobra refaz uma vez, e a IA recebe o que rendeu no canal');
}

// 22/12/2026: vídeo pronto e aprovado não se perde porque o Telegram caiu
async function testeVideoSemTelegram() {
  testeMelhorias();
  await testeLongo();
  await testeCenasSemIA();
  const caiu = async () => { throw new Error('Telegram (sendVideo): sem conexão (fetch failed)'); };
  assert.deepStrictEqual(await c.videoNoTelegram({}, 'v.mp4', true, caiu), {}, 'aprovado pelo editor: o vídeo segue');
  await assert.rejects(c.videoNoTelegram({}, 'v.mp4', false, caiu), /sem conexão/, 'quem aprova é o Igor: sem mensagem não há botão');
  assert.strictEqual((await c.videoNoTelegram({}, 'v.mp4', true, async (m, x, a) => ({ message_id: m === 'sendVideo' && a.video === 'v.mp4' ? 7 : 0 }))).message_id, 7);
  n++; console.log('✅ produção: Telegram fora do ar não joga fora o vídeo aprovado');
}

// 26/12/2026: vídeo agendado no Buffer que não entrou no YouTube vira aviso, com o motivo, uma vez só
async function testeConferenciaYoutube() {
  const k = require('./conferencia');
  const agora = new Date('2026-12-25T23:00:00Z');
  const p = (id, quando, extra) => Object.assign({ id, roteiro: { titulo: 'T ' + id }, buffer_auto: { youtube: { id: 'b' + id, quando } } }, extra);
  const falha = { quando: '2026-12-25T21:30:00Z', motivo: 'recusado' }, semPost = { buffer_auto: {}, buffer_falha: falha };
  const pautas = [
    p('erro', '2026-12-25T21:30:00Z'), p('foi', '2026-12-25T10:30:00Z'), p('sumiu', '2026-12-25T15:30:00Z'), p('rede', '2026-12-25T21:30:00Z'),
    p('cedo', '2026-12-25T22:50:00Z'), p('futuro', '2026-12-26T10:30:00Z'), p('velho', '2026-12-10T10:30:00Z'),
    p('semagenda', '', Object.assign({ redes: { instagram: { id: '1' } } }, semPost)),
    p('cancelado', '', semPost), p('amao', '', Object.assign({ redes: { instagram: { id: '1' } }, buffer: { publica_em: 'x' } }, semPost)),
  ];
  const avisos = [], salvas = [];
  const m = { avisar: async t => { avisos.push(t); }, youtube: async (_, q) => q === '2026-12-25T10:30:00Z',
    buffer: async id => { if (id === 'brede') throw new Error('sem conexão'); return id === 'berro' ? { status: 'error', motivo: 'limite do canal' } : { status: 'sent' }; } };
  const rodar = extra => k.conferir({}, pautas, x => salvas.push(x.id), agora, Object.assign({}, m, extra));
  await assert.rejects(rodar({ avisar: async () => { throw new Error('Telegram caiu'); } }));
  assert.ok(!pautas[0].youtube_conferido, 'aviso que não saiu não conta como avisado');
  assert.deepStrictEqual((await rodar()).map(x => x.pauta.id), ['erro', 'sumiu', 'semagenda']);
  assert.ok(avisos.length === 1 && /limite do canal/.test(avisos[0]) && /não aparece no canal/.test(avisos[0]) && /recusado/.test(avisos[0]));
  assert.ok(pautas[1].youtube_conferido.ok && salvas.includes('foi') && !pautas[3].youtube_conferido, 'sem resposta: confere de novo depois');
  assert.strictEqual((await rodar()).length, 0); assert.strictEqual(avisos.length, 1, 'avisa uma vez só');
  assert.strictEqual(k.decidir({ buffer: { status: 'sent' }, noYoutube: null, minutos: 500 }).ok, true, 'sem a chave do YouTube vale o Buffer');
  assert.strictEqual(k.decidir({ buffer: { status: 'scheduled' }, noYoutube: false, minutos: 30 }), null);
  assert.ok(k.decidir({ buffer: { falhou: 'x' }, noYoutube: null, minutos: 25 * 60 }).problema, 'nunca desiste em silêncio');
  // a coleta de números tem fila própria: na fila dos outros, o GitHub cancelava
  const fila = a => (fs.readFileSync(path.join(c.RAIZ, '.github', 'workflows', a), 'utf8').match(/^  group: (\S+)/m) || [])[1];
  for (const a of fs.readdirSync(path.join(c.RAIZ, '.github', 'workflows'))) if (a !== 'metricas.yml') assert.notStrictEqual(fila(a), fila('metricas.yml'), a);
  n++; console.log('✅ YouTube: vídeo que não entrou no canal vira aviso com o motivo, e a coleta de números tem fila própria');
}

// 28/12/2026: YouTube pela API primeiro, Buffer de reserva (veio do E Você?)
async function testeYoutubeDireto() {
  const k = require('./cliques'), avisos = [], enviados = [], reg = [];
  const nova = x => Object.assign(pautaTeste(), { id: 'X261226-9', status: 'video_aprovado', video: { duracao: 40 }, vence_em: '2026-12-27T03:00:00Z' }, x);
  const base = { salvar: () => {}, avisar: async t => avisos.push(t), registrar: d => reg.push(d), buscarVideo: async () => ({ arquivo: 'v.mp4' }) };
  const antesJ = c.acrescentarJsonl; c.acrescentarJsonl = () => {};
  try {
    // o YouTube recusado pelo Buffer não impede o TikTok
    let p = nova();
    const buffer = { canais: async () => [{ id: 'y', service: 'youtube', name: 'Y' }, { id: 't', service: 'tiktok', name: 'T' }], linkPublico: async () => 'u',
      criarPost: async d => { if (d.servico === 'youtube') throw new Error('LimitReachedError (1)'); return { id: 'tt' }; } };
    const rec = await k.bufferAutomatico(p, '2026-12-26T22:00:00Z', [{ servico: 'youtube', nome: 'Y' }, { servico: 'tiktok', nome: 'T' }], Object.assign({ buffer }, base));
    assert.deepStrictEqual(rec.map(x => x.servico), ['youtube']); assert.strictEqual(p.buffer_auto.tiktok.id, 'tt'); assert.ok(!p.buffer_auto.youtube);
    // marca o horário; o que já está no Buffer nesse horário fica lá; mudou o horário, sai do Buffer
    p = nova({ buffer_auto: { youtube: { id: 'a', quando: '2026-12-26T15:00:00Z' } } }); const apagados = [], apagar = async id => apagados.push(id);
    assert.strictEqual(await k.marcarYoutube(p, '2026-12-26T15:00:00Z', apagar), false); assert.ok(!p.youtube_pendente);
    assert.strictEqual(await k.marcarYoutube(p, '2026-12-26T22:00:00Z', async () => { throw new Error('caiu'); }), false, 'não apagou: não duplica');
    assert.strictEqual(await k.marcarYoutube(p, '2026-12-26T22:00:00Z', apagar), true); assert.deepStrictEqual(apagados, ['a']);
    // antes da hora não vai; na hora vai uma vez só
    const m = Object.assign({ pautas: [p], publicar: async d => { enviados.push(d); return { id: 'yt1', url: 'https://youtu.be/yt1' }; } }, base);
    await k.enviarYoutube(cfg, new Date('2026-12-26T21:00:00Z'), m); assert.strictEqual(enviados.length, 0);
    await k.enviarYoutube(cfg, new Date('2026-12-26T22:01:00Z'), m); await k.enviarYoutube(cfg, new Date('2026-12-26T22:30:00Z'), m);
    assert.strictEqual(enviados.length, 1); assert.strictEqual(p.redes.youtube.id, 'yt1'); assert.ok(enviados[0].descricao.length > 20);
    assert.strictEqual(reg[0].via, 'youtube_api');
    // API falhou: tenta de novo e, na 3ª, vai pelo Buffer; erro sem jeito vai na 1ª; Buffer recusou, pacote à mão
    const reservas = [], manuais = [];
    const falha = (msg, extra) => Object.assign({}, m, { publicar: async () => { throw new Error(msg); }, pacoteManual: async (pp, qq, redes) => manuais.push(redes),
      reservaBuffer: async pp => { reservas.push(pp.id); return { ok: true }; } }, extra);
    const q = nova({ youtube_pendente: { quando: '2026-12-26T22:00:00Z' } }); avisos.length = 0;
    for (let i = 0; i < 7; i++) await k.enviarYoutube(cfg, new Date('2026-12-26T22:05:00Z'), falha('caiu', { pautas: [q] }));
    assert.strictEqual(reservas.length, 1); assert.ok(!q.youtube_pendente); assert.strictEqual(avisos.length, 2); assert.ok(/Buffer, publicando agora/.test(avisos[1]));
    const q2 = nova({ youtube_pendente: { quando: '2026-12-26T22:00:00Z' } }); reservas.length = 0;
    await k.enviarYoutube(cfg, new Date('2026-12-26T22:05:00Z'), falha('login no Google: 400 invalid_grant', { pautas: [q2] }));
    assert.strictEqual(reservas.length, 1);
    const q3 = nova({ youtube_pendente: { quando: '2026-12-26T22:00:00Z', falhas: 2 } });
    await k.enviarYoutube(cfg, new Date('2026-12-26T22:05:00Z'), falha('caiu', { pautas: [q3], reservaBuffer: async () => ({ ok: false, motivo: 'LimitReachedError' }) }));
    assert.deepStrictEqual(manuais, [['youtube']]);
    assert.ok(k.semJeitoNaApi('envio: 403 quotaExceeded') && !k.semJeitoNaApi('fetch failed'));
    // a reserva de verdade publica agora só o YouTube
    const criados = [], bufOk = Object.assign({}, buffer, { criarPost: async d => { criados.push(d); return { id: 'yb' }; } });
    const res = await k.youtubePeloBuffer(nova(), { buffer_auto: { youtube: 'Y', tiktok: 'T' } }, Object.assign({ buffer: bufOk }, base));
    assert.ok(res.ok); assert.strictEqual(criados.length, 1); assert.strictEqual(criados[0].quando, null);
    // cancelou o agendamento: o YouTube direto também não sai
    const s = nova({ agendado: '2026-12-26T22:00:00Z', youtube_pendente: { quando: '2026-12-26T22:00:00Z' } });
    k.aplicarAcao(s, 'a0', '09h00', '2026-12-26T12:00:00Z'); assert.ok(!s.youtube_pendente);
  } finally { c.acrescentarJsonl = antesJ; }
  n++; console.log('✅ YouTube direto: API primeiro, uma vez só; API recusou → Buffer; Buffer recusou → pacote à mão');
}
require('./teste-redator');   // redator final (29/12/2026)
