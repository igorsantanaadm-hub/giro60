# Diário de bordo

- 24/11/2026: robô criado a partir dos irmãos. Motor do Sabia Não? (Telegram, cliques, Cloudflare, produção, voz Gemini+Kokoro, Meta, Buffer) + coleta e checagem de notícias do Jararaca (RSS, triagem, 2 veículos ou fonte oficial, agência republicada conta 1). Decisões do Igor: giro de 60 s em vídeo (5 notícias, 1 cena cada), neutro e factual, 2 edições por dia (7h30 e 18h30), contas já criadas.
- 24/11/2026: decisões de projeto: fotos de banco (Pexels/Pixabay, "Imagem ilustrativa") no lugar de imagem de IA (cena inventada de fato real engana); `vence_em` por giro (9 h) — não produz, não aprova nem publica notícia velha; sem lote semanal e sem "Guardar" (notícia não se estoca); fechamento fixo no código; prefixo de ID G. Trilhas: pulso e documentário do Jararaca (próprias).
- 24/11/2026: testado daqui: 39 testes sem internet; 12 feeds reais lidos (713 manchetes). Achados e corrigidos: Google News dá 429 com feeds simultâneos (agora 1,5 s entre feeds + nova tentativa) e o feed geral do g1 (100 notícias regionais) tomava todas as vagas (agora rodízio entre feeds e seções do g1). Telas renderizadas no Chrome local e conferidas. Montagem do vídeo (FFmpeg) e chamadas à IA ainda não rodaram: primeira prova no Actions.
- 25/11/2026: primeiro giro no ar nas 4 redes (G261125-2). Configuração: chave do Buffer certa é a da conta com os canais do Giro 60 (a copiada era do Jararaca); META_TOKEN é o access_token do bloco "Giro 60" com Instagram ligado (antes estava o do Insônia Diária). Recepção: a senha ia crua na URL do /instalar (agora codificada, 4 tentativas).
- 25/11/2026: [motor] achados que valem para o Sabia: YouTube pelo Buffer exige `categoryId` (aqui 25, Notícias); novo 📤 depois de falha recriava posts do Buffer já publicados (duplicata) — agora post "publicar agora" nunca é refeito. Instagram da conta nova deu "Request processing failed" no upload direto: plano B pelo link público da Cloudflare (`video_url`) publicou. IA escrevia "Giro sessenta": código corrige o nome.
- 25/11/2026: qualidade e métricas. Checagem exige 2 veículos RECONHECIDOS de grupos diferentes ou fonte oficial (5 de 13 notícias dos 1ºs giros tinham passado com sites como agendadopoder e nodal.am); faltando, busca extra só na grande imprensa; `veiculos_extras` no config. Fotos: casar com o assunto (satélite tinha ganhado foto da Lua). Podcast fora; 8→10 candidatas. Métricas: `robo/metricas.js` + workflow diário 22h17 (coleta em dados/metricas.jsonl) e relatório na segunda 9h17 (por rede, edição, editoria, retenção em %, melhores/piores). Buffer: consulta descoberta na hora (campos de métrica ainda não confirmados).
- 25/11/2026: conteúdo, fase 1 (decisões do Igor: crescer seguidores, público geral, linguagem que chama atenção sem tomar lado, duração e nº de notícias variáveis). Prompts reescritos: abertura de 1 fato (alerta se vier em lista), frases de impacto só com fonte (revisão confere), títulos com a palavra de busca primeiro, pergunta sobre a experiência da pessoa. IA escolhe 3 a 5 notícias na ordem de impacto (as de fora ficam em `noticias_fora`); 30–75 s; triagem pesa bolso/saúde/serviço e marca violência (máx. 1 por giro). Séries "Giro da manhã"/"Resumo do dia" com despedidas próprias. Visual: 1 foto a cada ~5 s (até 3 por notícia), destaque amarelo grande e "Fonte: g1 · Folha" na tela. Fase 2 (pendente): mapa e vídeos de banco.
- 26/11/2026: nenhum giro de manhã. As 2 rodadas barraram TODAS as 16 notícias pela regra de '2 reconhecidos' (a busca extra na grande imprensa não achou o 2º; a própria IA dizia 'amplamente confirmado'). Meio-termo: 2 veículos independentes com pelo menos 1 reconhecido (config `veiculos_reconhecidos_minimo: 1`; 2 = rigor máximo). Checagem com 503 do Google agora pula só aquela notícia (3 seguidas = desiste); antes derrubava a rodada. Busca extra passa a registrar no log o que achou ou o erro.
- 26/11/2026: 2ª rodada de teste também sem giro: a Tavily (modo notícias) trouxe 0 ou 1 matéria por notícia e a busca extra na grande imprensa voltou vazia em 6 de 8 (IPCA-15 incluído). Confirmação agora pelas MANCHETES do Google News (grátis): o mesmo fato em vários veículos, com o site de cada um (<source url>); entram na checagem como 'SÓ MANCHETE' — confirmam o fato central, nunca detalhe. Busca extra da Tavily removida (1 crédito a menos por notícia). Teste local: IPCA-15 com 8 veículos reconhecidos, ebola 2, tarifaço 3.
- 28/11/2026: Igor revogou a regra 'nunca imagem gerada por IA' (fica: marcar 'Imagem gerada por IA' e ligar o rótulo das redes). Vídeo ANIMADO (robo/animacao.js + visual.htmlAnimado): cada cena é uma página com setT(t), filmada quadro a quadro (24 fps) no Chrome e codificada pelo FFmpeg; legenda palavra por palavra (tempo repartido pelo tamanho da palavra, sem WhisperX), manchete entrando, número do destaque contando (só quando o destaque é quantidade), fotos com transição e zoom, barra de progresso andando. Sem biblioteca nova. Se falhar, volta às telas paradas e avisa. ~70–85 ms por quadro aqui (≈1,5–2 min por vídeo). 'Produzir vídeo' ganhou o modo teste (não muda a pauta).
- 28/11/2026: regras revistas pelo Igor — 2: sem risco e grátis (ler dado público pode; publicar só por API oficial); 3: qualquer IA grátis; 13: foto real de pessoa com licença pode, rosto gerado por IA nunca. Visual: telas animadas em TELA CHEIA (imagem no fundo com escurecimento, manchete embaixo, destaque no meio, fonte acima da legenda); custo de filmagem sobe (~186 ms/quadro aqui). Imagens geradas por IA por notícia (robo/imagens.js, FLUX na Cloudflare, campo novo imagem_ia no roteiro), marcadas 'Imagem gerada por IA', sem rosto reconhecível; foto de banco (agora em pé) de reserva. Precisa do segredo CF_API_TOKEN (Workers AI).
- 30/11/2026: agente revisor (robo/revisor.js), decisão do Igor: faz tudo sozinho. Pauta: travas + revisão + leitura final de editor (Gemini, prompt REVISOR_FINAL); com problema, pede correção ao próprio robô até 2× (`revisor_tentativas`); limpa → aprova e chama a produção; sem conserto ou IA fora → manda ao Igor com botões. Vídeo: checagem técnica; defeito → refaz 1×, depois chama. Agendamento nos cliques (chaves da Meta/Buffer): horário da edição; se passou e ainda vale, publica na hora. Regra 6 revista. Interruptor `revisor: sozinho|sombra|desligado`. Ainda não rodou no Actions.
- 30/11/2026: o revisor passou a ASSISTIR o vídeo (pedido do Igor: "quero que ele veja tudo"). Depois da checagem técnica, sobe o MP4 na API de arquivos do Gemini (grátis, mesma chave; apaga logo depois) com fatos, roteiro e linha do tempo; aponta imagem que não combina, rosto real em imagem de IA, imagem chocante, texto cortado ou errado, legenda fora da fala, voz ruim. Imagem ruim → troca os termos da foto (como o "cena 2: …") e refaz 1×. Sem conseguir assistir → não aprova às cegas: chama o Igor. Simulado sem internet; ainda não rodou no Actions.
- 01/12/2026: editor sem depender do Igor (decisões: 'na dúvida, fica de fora', inclusive imagem; 'o giro tem que sair'). Pauta: esgotadas as correções, problema de forma não segura; de conteúdo → título/pergunta/descrição viram texto seguro pelo código, notícia apontada é cortada (até 2 cortes) e o giro é reescrito; sem notícias → descarta e dispara nova busca (na 3ª da edição sai com o que tem). Vídeo: 1ª refação troca imagens, 2ª tira a imagem ruim; quebrado (sem som) não sai.
- 01/12/2026: [motor] reserva Groq (grátis): se o Gemini (2 modelos) falhar, a mesma pergunta vai para o Groq (gpt-oss-120b, JSON Schema convertido do formato do Gemini); o revisor que não consegue subir o vídeo ao Gemini manda 3 quadros por notícia ao qwen3.8-27b (sem som). Faltando notícia: rodada extra com +8 candidatas e outra com janela de 24 h; 2ª repescagem 6h47/16h47. Segredo GROQ_API_KEY pendente. Simulado sem internet; Groq ainda não chamado de verdade.
- 02/12/2026: Igor viu os vídeos com fundo só de cor. Causas: sem CF_API_TOKEN a IA não gera; a busca de foto exigia a 1ª palavra (ex.: 'brazilian'); a busca no Pixabay pedia só foto em pé (quase nada); e o editor tirava a imagem na 2ª recusa. Agora: substantivo principal ignora adjetivo/nacionalidade, sem filtro de orientação, buscas cada vez mais largas e foto genérica da editoria antes de cair no fundo de cor (também quando o editor tira a imagem). Novo: VÍDEO de banco no fundo da 1ª parte de cada notícia (Pixabay/Pexels; config fundo_video), posicionado quadro a quadro na filmagem. Também: campo vazio não vai ao Telegram (vídeo aprovado sozinho pelo editor caía) e falha de publicação vai para o log.
- 02/12/2026: G261202-1 falhou 4 vezes ("FFmpeg: Output file does not contain any stream"). Causa: o vídeo de fundo (mudança de hoje) usou $('video.fx').map na página da animação; $ pega UM elemento (lista é $$), então a página de TODA cena dava erro e nunca ficava pronta. Corrigido em visual.js, com teste que barra $ usado como lista. Segundo problema: o erro do FFmpeg derrubava o robô e escondia o erro do Chrome, e o plano B (telas paradas) nunca rodava; agora o erro verdadeiro aparece e o plano B entra. Conferido com Chrome + FFmpeg: cena com vídeo filmada e mexendo. 64 testes.

## 02/12/2026 — [motor] largada pela Cloudflare
- O horário automático do GitHub atrasava as pautas (Giro 60: 5h37 virou 7h58). Agora a recepção (Worker) tem uma
  "largada": no horário de config.yml → largadas, chama a "Pautas da edição" na hora (repository_dispatch "largada").
- O cron do pautas.yml fica de reserva; se o giro da edição já existe, a rodada só confere e para. Lógica em
  cloudflare/largada.mjs (testada); a instalação grava os horários no wrangler.toml. Precisa rodar "Instalar a recepção".

## 03/12/2026 — notícia sob encomenda (/pauta)
- Igor manda /pauta <notícia> (ou "Run workflow" em "Notícia sob encomenda") e ela vira notícia OBRIGATÓRIA do próximo giro.
  O encomenda.yml (grupo próprio) busca e checa pelo mesmo caminho da rodada (pesquisarNoticia + checar + aplicarRegras) e grava dados/pedidos/<id>.json;
  só depois de salvar conta no Telegram se passou ou o motivo. A rodada põe as pedidas na frente; o roteiro tem que dar cena a elas (o código confere e pede 1× de novo).
- Vale 24 h (pedido_validade_horas); giro descartado devolve o pedido; cortado pelo editor, o Igor vê o motivo. Sem conseguir chamar o workflow, o /pauta guarda e a rodada checa. 71 testes.

## 04/12/2026 — [motor] conferência das imagens de IA
- Veio do Sabia Não (lá saiu cabra de duas cabeças e um cavalo num vídeo de cabras: prompt sem o nome do bicho e dois bichos colados, que o FLUX-schnell funde).
- Agora cada imagem de IA é conferida logo depois de gerada (imagens.gerarConferida): o Gemini olha a imagem (reserva: Groq que enxerga) e reprova sujeito errado, bicho a mais, anatomia errada, rosto reconhecível e letras/logos. Refaz até tentativas_imagem (3); não passou, a cena usa a foto de banco, como já fazia.
- Roteiro: imagem_ia com UM sujeito pelo nome exato e sem bichos/pessoas parecidos encostados. Estilo pede anatomia normal. servicos.gemini aceita imagem junto (inline_data).
- config.yml: conferir_imagens, tentativas_imagem. Grátis (cota do Gemini; ~1 pedido a mais por imagem). Testes novos de conferência.
- 04/12/2026: métricas completas (pedido do Igor, para a aba Métricas da Central). Novo robo/seguidores.js: 1 vez por dia grava em dados/seguidores.jsonl os seguidores do Instagram e do Facebook (Meta) e os inscritos do YouTube (YouTube Data API, chave grátis YOUTUBE_API_KEY; sem ela só pula — passo a passo em docs/youtube.md). Roda no fim do coletor das 22h17.
- O Buffer não informa seguidores (nenhum campo na API) e não há fonte grátis simples para o TikTok: TikTok fica sem seguidores por enquanto.
- Buffer: post sem "metricsUpdatedAt" agora vira "o Buffer ainda não recebeu os números" em vez de 0 em tudo (os zeros do TikTok eram isso: as contas do TikTok ainda não têm posts).

## 05/12/2026 — [motor] métricas completas, parte 2 (pedido da Central)
- Facebook: além dos plays, pede `post_video_likes_by_reaction_type` e `post_video_social_actions` (só `read_insights`, que o token já tem) e grava curtidas, comentários e compartilhamentos com os nomes que a Central entende.
- YouTube: novo `robo/youtube.js`. Quando o Buffer falha (ex.: VARzeiro "Post not found"), pergunta direto à YouTube Data API (mesma chave grátis dos inscritos, 3 unidades por rodada) e acha o vídeo pelo horário de publicação (até 3 h). Linha marcada com `fonte: "youtube"`.
- `seguidores.js` passou a exportar `idCanalYoutube` (mesma lógica de antes). Testes novos sem internet.
- Ficam de fora: seguidores do TikTok (API oficial exige aprovação do app) e do X (API agora é paga por uso).

## 07/12/2026 — [motor] imagens conferidas, bancos livres, cartões e menos avisos
- Edição decidida pela largada (agenda.edicaoDaRodada): cron atrasado não faz mais a edição seguinte; perto da hora só registra. Telegram sem rotina: sai "no ar", "Uso desta rodada", resumo das 21h37 e relatório de segunda; fica só erro e o aviso do token da Meta (inválido ou ≤ 14 dias).
- Abertura com imagem errada: o revisor via 3 numerações (lista, cena, "imagem da notícia N") e mandava trocar a cena errada. Agora tudo é "cena N" na ordem do vídeo.
- Toda imagem (IA, foto de banco, vídeo pela miniatura, foto da matéria) é conferida contra a NOTÍCIA; reprovada, vai para a próxima. Bancos novos com licença e crédito automáticos: agências (Brasil/Senado/Câmara), Openverse, Wikimedia (CC0/PDM/BY/BY-SA); ordem em `ordem_imagens`, Pixabay por último antes da IA.
- Política e economia viram cartão de texto+número (`cartoes`, campo `destaque`/`contexto` do roteiro). Acervo (.acervo no actions/cache) guarda as imagens aprovadas: o refazer troca só as cenas reclamadas. Do Sabia Não: pausa na falta de cota da Cloudflare, conta CF_IMAGENS_*, tentativas_imagem 2.

## 08/12/2026 — gráfico do Banco Central, mapa do IBGE e telas mais vivas (vindos da fábrica)
- Teste na pasta `fabrica` (refez o giro de 03/12) aprovado pelo Igor; ele pediu para levar tudo ao robô. Novo `robo/dados_oficiais.js`.
- Dólar/Selic/IPCA na manchete de economia → gráfico da série do BC que se desenha com a fala (linha no número dito, bolha com valor e data). Notícia do Brasil com 1 estado citado → mapa do IBGE: Brasil → estado (no nome dito) → cidade em vermelho. Sem imagem nessas cenas; falhou a API, volta ao cartão/foto.
- Faixa vermelha de transição em toda cena, logo que "bate" na abertura e botão "SEGUE O CANAL" pulsando no fim. Config: `dados_oficiais`, `graficos`, `mapas`.
- Ficou de fora (precisa de decisão): crachá com nome e cargo de quem é citado (cargo errado na tela é erro factual; exige campo novo no roteiro checado por código).

## 09/12/2026 — vídeo aprovado à mão agora se agenda sozinho [motor]
- No E Você? uma história aprovada pelo Igor nunca saiu: o robô esperava um 2º clique em "agendar". Com `revisor: sozinho`, o ✅ Aprovar vídeo agora marca `revisor_agendar` e o agendamento automático põe no horário da edição; os botões continuam para mudar. Editor desligado: nada muda. +1 teste.

## 10/12/2026 — vigia de riscos: o robô anota as próprias cotas em `dados/cotas.json` [motor]
- A Central (só lê) passa a avisar antes de faltar vídeo. Novo `robo/cotas.js` (igual no Sabia, Giro 60, VARzeiro e E Você?): conta imagens da Cloudflare (58 neurons por imagem, 10 mil/dia), Gemini texto e voz, Groq, Tavily e Pixabay, e anota `esgotada_em` quando o serviço diz que a cota do dia/mês acabou.
- `producao`: vídeo montado zera `falhas_seguidas`; cada produção que falha soma. Grava sozinho no fim de cada rodada; o `git add ... dados` que já existe leva o arquivo junto. Formato: `central/docs/formatos.md` → "Vigia de riscos".
- "conta" é um apelido (serviço + 6 letras embaralhadas da chave, ex.: `gemini-3fa9c1`), nunca a chave: chave igual em robôs diferentes = mesmo apelido = a Central mostra a cota dividida. 100 testes.

## 12/12/2026 — [motor] quadro 0 com o gancho (auditoria de 12/12, item 1)
- O quadro 0 (capa padrão e 1ª imagem no feed) saía preto: fade de entrada na montagem final (`video.js`) + abertura que começava vazia (título, selo e número entravam aos poucos; o número contava e mostrava valores falsos, ex.: "R$ 1.442" para R$ 1.741).
- Agora: sem fade de entrada (`filtroImagem`, o de saída fica para o item 5) e a abertura (`gancho`) já nasce pronta: selo, título e número real no quadro 0; o movimento é a faixa vermelha e uma batida do número. Gráfico da abertura já desenhado. As notícias não mudaram.
- Para copiar: `robo/visual.js` (setT: `pronta`/`ABERTURA_ADIANTA`; `extras.grafico` com t0 −1 na abertura) e `robo/video.js` (`filtroImagem`). Teste novo abre a página no Chrome e confere o 1º segundo quadro a quadro (sem Chrome, pula). 105 testes.

## 12/12/2026 — [motor] número sempre real na animação (auditoria de 12/12, item 2)
- Nas notícias, o número grande contava do zero ("R$ 1 bi", "R$ 5 bi" para R$ 7 bi). Agora entra já com o valor real; só o "pulo" anima. A função `contagem` saiu de `animacao.js` (e da página).
- A bolha do gráfico do BC mostrava contas intermediárias entre dois meses com a data de um mês real ("R$ 5,17 em 01/10" quando o dado era 5,12). Agora mostra só o ponto real da série mais perto da ponta da linha, com a data dele.
- Para copiar: `robo/visual.js` (setT → destaque com `C.destaque`; `grafico()` → bolha em `P[k]`/`vs[k]`) e `robo/animacao.js`. Teste no Chrome confere quadro a quadro número e bolha. 105 testes.

## 12/12/2026 — [motor] texto dentro da área segura das redes (auditoria de 12/12, item 3)
- Título, legenda falada e fonte ficavam entre 62% e 84% da altura, embaixo da descrição e dos botões do Reels/TikTok/Shorts; gráfico e bolha iam até a coluna de botões.
- Nova `AREA_SEGURA` em `robo/visual.js` (topo 288, base 1248, esquerda 72, direita 880, em 1080×1920; pela rede mais rígida: Meta 14/35/6%, Shorts 288/672/192, TikTok ~240/660/180). Todas as telas (foto, cartão, gráfico, mapa, abertura, fechamento e o plano B parado) foram reposicionadas; caixa do mapa em `dados_oficiais.js`; nomes do mapa diminuem para caber.
- Teste novo no Chrome confere, a cada 0,5 s, que todo texto visível está dentro da área. Marca, data e crédito continuam no topo (itens 4 e 6). 115 testes.

## 15/12/2026 — 🔎 "Checagem do viral": 3º vídeo do dia, em teste (ter, qui e sáb, 12h30)
- Base: reels do @explicadinho.br ("imposto do pecado", ~58× a mediana do perfil). 1 assunto que está circulando, em 4 capítulos com nome fixo na tela (O susto, A explicação, Até onde vai, O que muda), 70 a 110 s; fecho "Manda esse vídeo pra quem recebeu essa história".
- Mesmo caminho do giro (`edicao.formato: 'viral'`, `r.cfgDoFormato`): coleta com os feeds de sempre + Aos Fatos, Lupa e Estadão Verifica (RSS grátis), triagem própria (`TRIAGEM_VIRAL`: boato de bolso/saúde/serviço; boato de briga política = nota baixa), mesma checagem, roteiro `ROTEIRO_VIRAL` (boato nunca dito como fato).
- Agenda: largada 10h37 (Cloudflare + cron de reserva só ter/qui/sáb); fora dos dias, a rodada não faz nada. O viral fica FORA de `edicoes()`: botões de agenda, /pauta e "próximo livre" continuam com os 2 giros. Teste manual: "Pautas" → Run workflow → formato viral.
- Corrigido junto: asterisco de fechar antes de pontuação ("*taxado*?") aparecia na tela. Tela final sem "Checadas em 2 veículos" (pedido do Igor): agora "Todo dia às 07h30 e 18h30". 103 testes. Tavily: ~100 créditos/mês a mais (docs/custos.md).

## 16/12/2026 — resumo da semana: vídeo longo no YouTube (veio do VARzeiro)
- Pedido do Igor (mesmo formato do VARzeiro). `robo/semana.js` + `semana.yml` (domingo 11h17, longe do VARzeiro às 9h07): junta as notícias dos giros que foram ao ar na semana (sem pesquisa nova; viral fica de fora), a IA escolhe 8 a 10 e escreve a fala longa, as telas vêm dos giros. Revisor: grave reescreve 1 vez, depois corta o capítulo; sobrou problema, não sobe sozinho.
- `robo/horizontal.js` (cena em pé à esquerda + painel de capítulos, capa, prévia) com as cores e a marca do Giro 60; envio direto pela API do YouTube (`robo/youtube_envio.js`, `ferramentas/youtube-autorizar.js`), categoria 25, trava de canal ("giro60", sem contar espaço). Sem os 3 segredos: pacote no Telegram + artefato.
- `producao.js`: narração em partes, até 6 fotos por capítulo, limites de duração da pauta (`limites`) na checagem técnica, e o capítulo não aparece na cena em pé (o viral usa esse campo). Sem placares. Descrição do YouTube leva o crédito das imagens.
- Testado: 7 testes novos (110), seleção com as pautas reais (32 notícias sem repetir nos últimos 7 dias), painel e capa no Chrome, montagem com FFmpeg num vídeo de teste. Falta: os 3 segredos do YouTube e o 1º teste no GitHub (Run workflow com "Só testar").
- 1º teste no GitHub (16/12): 3:24, 9 capítulos (a voz lê mais rápido que a estimativa: 235 s estimados, 204 reais). O alvo da fala subiu para mínimo + 30 s e a IA usa 9 ou 10 notícias.

## 17/12/2026 — [motor] cliques parados: nome da conta da Cloudflare mudou
- Por volta das 19h os "Cliques do Telegram" dos 4 robôs falharam juntos com `recepção da Cloudflare (/fila): fetch failed` (o código já tenta 3 vezes).
- Causa: o Igor trocou o nome da conta na Cloudflare (para o nome dele não aparecer no navegador). Esse nome faz parte do endereço `*.workers.dev`, e os robôs e o webhook do Telegram continuavam no endereço antigo, que deixou de existir.
- Conserto: "Instalar a recepção (Cloudflare)" rodado nos 4 robôs; o `cloudflare/endereco.txt` passou para o endereço novo e o webhook foi religado sem apagar os cliques pendentes. Cliques testados logo depois: verdes nos 4.
- Regra: mudou o nome da conta (subdomínio) da Cloudflare → rodar "Instalar a recepção" em cada robô na hora.

## 18/12/2026 — [motor] menos texto na tela (auditoria de 12/12, item 4; regra confirmada pelo Igor)
- Na tela só o aviso curto da imagem (`rotuloDaImagem`: "Imagem ilustrativa", "Vídeo ilustrativo", "Imagem gerada por IA"), agora na linha da editoria, dentro da área segura e legível (28 px). Autor e licença ficam só na legenda das redes ("Imagens: ..."). Regra do CLAUDE.md atualizada.
- O selo amarelo do número some quando o título já mostra o mesmo número (`repeteNoTitulo`); no cartão o número grande fica.
- Corrigido junto: no plano B (telas paradas) a imagem de IA saía como "Imagem ilustrativa"; agora o `ia` chega à tela. Data e selo da série ficam para o item 6. 126 testes.

## 18/12/2026 — [motor] tela final junto da última notícia (auditoria de 12/12, item 5)
- A despedida tinha tela própria e parada (~5 s sem notícia) e o vídeo escurecia até o preto: no loop, corte seco. Agora (`fechamento.modo: junto`) a fala da despedida vai por cima da ÚLTIMA notícia: a imagem e o título continuam e a chamada (texto da tela da série + botão pulsando) entra no topo da área segura. A imagem não escurece mais no fim (o som segue com fade curto).
- Para copiar: `animacao.juntarFechamento` (pura), `cena.chamada` na `linhaDoTempo`, `htmlChamada` em `visual.js` (vídeo e plano B), `video.filtroImagem` sem fade e a seção `fechamento` no config.yml (modo, botão, frase). `modo: tela` volta à tela própria. Resumo da semana (deitado) não muda.
- Falas e textos das séries (SERIES, FECHAMENTO_FALA) não foram tocados. 129 testes.

## 20/12/2026 — [motor] filmagem: FFmpeg que não abre não derruba mais o robô; push com 4 tentativas
- O `robo/animacao.js` estava na versão antiga: se o FFmpeg não abrisse (`spawn ffmpeg ENOENT`) ou saísse no meio (`EPIPE`), o erro estourava solto e derrubava o robô sem o plano B (telas paradas). Veio a versão do VARzeiro (#10): erro volta para a produção e o FFmpeg só é morto se estiver vivo (o `kill(0)` que congelava a máquina). +1 teste (111).
- 30 workflows dos 4 robôs (e-voce, giro60, sabia-nao, varzeiro) salvavam com `git pull --rebase && git push` UMA vez só: se outro robô salvasse no meio ou a rede do GitHub caísse (fafito, 18/12: "GnuTLS recv error"), o trabalho da rodada se perdia.
- Agora são até 4 tentativas (espera 5, 10, 15, 20 s; desfaz rebase com conflito antes de tentar de novo). Se as 4 falharem, o aviso no Telegram sai como antes.

## 21/12/2026 — feeds a mais e leitor do UOL
- Pedido do Igor. Entraram: g1 Principais, UOL Notícias e UOL Economia (BBC e Google Notícias já estavam).
- O UOL manda data em português e acento em ISO-8859-1: o leitor ignorava o feed inteiro sem avisar. Corrigido em `lerRss` e `lerFeed`.
- Reuters ficou de fora: não consegui testar o feed direto, e pelo Google Notícias vieram 4 itens, o primeiro sem título. NewsAPI/GNews não entraram: pedem chave e o plano grátis tem restrições.

## 21/12/2026 — [motor] proteções da fábrica no vídeo pronto (só avisam)
- `robo/fabrica.js`, igual em todos os canais: primeiro/último quadro preto, imagem parada por 5 s ou mais, volume e pico medidos no MP4. ~10 s por vídeo.
- Não barra nada: vira a linha "🏭 Só aviso" no Telegram e `avisos_fabrica` na pauta. Depois de uma semana de medidas, decidir o que passa a refazer o vídeo.
- Calibrado com 6 Reels reais do Jararaca (nenhum alarme) e 3 vídeos com defeito de propósito (todos pegos); zoom lento não conta como parado.

## 22/12/2026 — quadro 0, área segura e tela final entram no ar (pedido 3 aproveitado, OK do Igor)
- Itens 1 a 5 da auditoria de 12/12 juntados à versão principal; o fundo da chamada final ficou opaco (o número da notícia aparecia por trás).
- Para voltar à tela final antiga: `fechamento.modo: tela` no config.yml.

## 22/12/2026 — estoque de reserva (pedido do Igor)
- Notícia vence em horas, então a reserva é outro formato: "Giro explica", vídeo que não envelhece. Temas em `reserva_temas.yml`.
- Mesma checagem (2 veículos ou fonte oficial), mesmo editor; trava nova barra "hoje", "este ano", 2026 etc. Na dúvida, troca de tema.
- Sai só se o horário (7h30 e 18h30) ficou vazio 90 min depois. Máximo de 1 feita por dia, até 3 guardadas, validade de 45 dias.
- Desligar: `reserva.ativo: false` no config.yml.

## 22/12/2026 — teste que pedia FFmpeg parou o robô de 22h53 a hoje
- O teste de área segura (#3) usava o FFmpeg, que só é instalado na produção; pautas, cliques e métricas falhavam no `npm test`. A edição das 7h30 não saiu.
- A foto de teste agora sai do navegador. Regra: `npm test` tem de passar sem FFmpeg (conferir com o PATH sem ele antes de juntar).
- Junto: no estoque de reserva, o destaque da tela tem de vir em algarismos (no VARzeiro saiu "mil novecentos e cinquenta e q").

## 22/12/2026 — estoque de reserva com fotos
- No estoque nenhuma editoria vira cartão: um tema de economia saía com as 4 partes iguais, sem foto (G261222-1).

## 22/12/2026 — reserva: intervalo de tempo inventado não passa
- V261222-4 disse que a taça foi achada "meses depois" do roubo; os fatos só diziam "meses antes da Copa". O editor (IA) não viu.
- Agora o código compara "dias/meses/anos depois ou antes" com os fatos checados; sem base, manda corrigir ou troca de tema. Vale só no estoque.

## 22/12/2026 — [motor] Telegram fora do ar não joga fora o vídeo pronto
- A V261222-5 do VARzeiro ficou pronta e aprovada, mas a mensagem do Telegram falhou ("sem conexão") e o vídeo se perdeu.
- Com o editor aprovando sozinho, o robô anota no log e segue: guarda o vídeo no GitHub e agenda. Se é o Igor que aprova, o erro continua (precisa do botão).

## 22/12/2026 — [motor] foto de banco que ninguém conferiu não entra no vídeo
- Com Gemini e Groq sem cota, o robô usava a foto sem olhar: a V261222-5 do VARzeiro ganhou uma personagem 3D de decote e um videogame antigo.
- Agora, sem conferência, a cena usa imagem de IA, a foto anterior já conferida ou o cartão de texto. O vídeo sai do mesmo jeito.
- Estoque: refazer troca só a imagem recusada (antes trocava as das 4 partes, porque todas são da mesma notícia).

## 24/12/2026 — [motor] estilos visuais em rodízio
- Pedido do Igor: mais tipos de vídeo e imagem em todos os canais. `robo/estilos.js` escolhe um estilo por vídeo (o que está há mais tempo sem sair) e redesenha as fotos e os vídeos de fundo: jornal, risografia, pixel, cordel, giz, quadrinho, planta, gravura, aquarela, camadas, colagem e papel 3D (a lista de cada canal fica no config.yml, `estilos`).
- Papel 3D (`robo/papel3d/`, papercraft + three, MIT, grátis): ~1,3 min por foto, só com mais de `folga_papel3d_min` até a publicação. Limite da produção: 45 → 110 min.
- Notícia triste: só estilos sóbrios. Foto de agência (Agência Brasil, Senado, Câmara): sempre natural. Editor mandou refazer ou o estilo falhou: fotos naturais.

## 24/12/2026 — [motor] estilos que criam a cena pela fala
- Pedido do Igor: estilo é código no robô, não cena pronta. Três estilos novos (`robo/encena/`) criam uma cena NOVA pela fala de cada parte: bonecos em cenário 3D, desenho animado e peças 3D (painel, dominó, balança, contador, mergulho, placar).
- 1 pedido de IA grátis por vídeo; o código confere a receita (texto na tela só se estiver no roteiro). IA fora do ar: a cena sai pelas palavras da fala. Leva menos de 1 min por 2 cenas.
- Notícia triste não usa esses estilos. Falhou: fotos naturais. Cores e faixa livre de texto: `config.yml` → `estilos` → `cena`.

## 25/12/2026 — [motor] notícia em cartão de texto também ganha desenho
- Pedido do Igor: no teste do Giro 60 a 1ª notícia (reforma tributária) saiu em cartão, sem cena. Com os estilos que criam a cena, o cartão simples vira desenho.
- Gráfico do Banco Central, mapa, placar e cartão de modelo continuam. O desenho falhou: volta o cartão. Nos outros estilos nada muda.

## 2026-12-25 — Vídeo longo de domingo em tela cheia, com cenas desenhadas **[motor]**
- Pedido do Igor: levar o visual novo do Sabia Não? para os outros canais. Fica em `robo/longo` (`canal.js` = o que é só deste canal). Desenhos e fonte no repositório: nada novo para instalar.
- Cartão da direita: editoria, número, fato e as 2 fontes. A IA não pode usar carimbo, balão de fala, proporção inventada nem rosto com expressão. O gráfico do Banco Central e o mapa ainda não entram neste formato.
- DESLIGADO (`config.yml` → `semana.montagem: animada`). Teste: Actions → semana → `montagem: palco` (manda no Telegram, não publica). Se falhar, sai o formato com painel, com a mesma voz.
- Ensaio curto daqui, com voz de reserva: a cota do gemini-3.6-flash já tinha acabado e o modelo de reserva fez as cenas. Cota do dia esgotada agora vai direto para a reserva.

## 25/12/2026 — [motor] fase 1: peças iguais vêm da fábrica
- Pedido do Igor: passar os canais antigos para o esquema novo. `cotas`, `aviso`, `youtube`, `fabrica`, `estilos`, `encena` e `papel3d` saíram daqui e moram em `fabrica/robos/`; aqui ficou só a ligação.
- O `npm ci` baixa a fábrica presa a um commit (`package.json`). Mudança lá só chega aqui quando esse commit for trocado; voltar atrás = commit antigo.
- Conferido: os 15 estilos e a conferência do MP4 saem idênticos, byte a byte, aos de antes. Falta ver rodando no Actions.
- Cuidado: não fechar o repositório `fabrica` sem dar chave de leitura aos robôs; o `npm ci` falha e o robô para.

## 25/12/2026 — [motor] filtro de assunto sério ampliado nos estilos
- Pedido do Igor: o filtro só pegava morte e tragédia; "homem é baleado" ou "casos de câncer" podiam sair com bonecos coloridos.
- `estilos.assuntoSerio` agora pega também violência, crime, doença, preconceito, desaparecimento, demissão em massa e fome. Nesses, só os estilos sóbrios da lista do canal.
- Ficam de fora de propósito: "tiro de meta", "presa" (bicho), técnico demitido. Mesmo `robo/estilos.js` nos cinco canais. Teste novo.

## 25/12/2026 — melhorias que vêm da fábrica
- Conserto (`fabrica/robos/conserto`): tela preta, imagem parada e volume são arrumados no vídeo pronto. O que sobrar refaz o vídeo 1 vez; depois ele sai com aviso.
- Aprender (`fabrica/robos/aprender`, `config.yml` → `aprender`): a escolha do assunto e a abertura recebem o que rendeu mais e menos. Só desempata. Horário não muda sozinho.
- Cortes (`fabrica/robos/cortes`, `config.yml` → `semana.cortes`): 2 notícias do resumo da semana viram vídeo curto e chegam no Telegram. Não publica.

## 26/12/2026 — [motor] vídeo que não entra no YouTube vira aviso; coleta de números volta a rodar
- Em 7 dias, só 7 de 18 vídeos entraram no YouTube: 7 agendados não apareceram (3 com erro confirmado no Buffer) e 4 nem foram agendados. Ninguém soube.
- `robo/conferencia.js`: a cada rodada dos cliques, confere no Buffer e no YouTube os vídeos com mais de 20 min e avisa uma vez no Telegram, com o motivo. Só lê, não publica de novo.
- Métricas canceladas de 23 a 25/12: dividiam a fila `giro-dados` com o estoque de reserva, e o GitHub só guarda 1 em espera. Agora têm fila própria.
- Falta: descobrir por que o YouTube recusa (o motivo virá no aviso) e ver a conferência rodando no Actions com as chaves de verdade.

## 26/12/2026 — revisor compara a imagem com o fato
- Pedido do Igor: o revisor do vídeo agora confere lugar, espécie ou objeto, cor, época e tom (guerra com fundo rosa passou no teste do vídeo longo).
- Só o pedido à IA mudou (`prompts.js → REVISOR_VIDEO`); quem decide continua sendo o código. Falta ver com o Gemini de verdade.

## 26/12/2026 — vídeo com estilo pontilhado não passa mais do tamanho
- No Giro 60, "risografia" e "jornal em retícula" deram 96 e 56 MB (o limite do Telegram é 50). O robô refazia no visual natural: perdia o estilo e gastava o dobro.
- A montagem final agora tem teto de tamanho (`fabrica` → `tetoDeTamanho`). Vídeo leve sai igual.

## 28/12/2026 — [motor] YouTube: API primeiro, Buffer de reserva (veio do E Você?)
- Pedido do Igor: o Buffer grátis só aceita 1 vídeo por dia no YouTube, e muitos vídeos não entravam lá. Agora o curto sobe pela API oficial (`youtube_direto: true`, `cliques.js → enviarYoutube`), logo depois do horário.
- O Buffer fica de reserva: sem os 3 segredos, vai por ele como antes; API recusou (token, canal, cota) ou falhou 3 vezes → Buffer na hora; Buffer recusou → pacote à mão. Uma rede recusada no Buffer não derruba mais a outra (TikTok sai mesmo se o YouTube for recusado).
- Métricas do vídeo que subiu direto vêm do YouTube. Falta: o Igor criar os 3 segredos (`docs/youtube-automatico.md`); dá para usar o mesmo app do Google dos outros canais. +1 teste.

## 28/12/2026 — [motor] fonte única confiável aprova
- Pedido do Igor: "se tiver uma fonte única e ela for confiável, pode aprovar". Antes, fato com 1 veículo só (sem fonte oficial) era rebaixado e o fato central derrubava a notícia.
- Agora vale se o veículo for de confiança: Agência Brasil, g1, O Globo, Valor, ge, Folha, Estadão, CNN Brasil, BBC, Reuters, AP e AFP (`regras.js → FONTES_UNICAS_CONFIAVEIS`; mais nomes em `config.yml → fontes_unicas_confiaveis`). Fica anotado em `fonte_unica_confiavel`.
- O resto da grande imprensa (R7, Terra, Metrópoles…) continua precisando de um 2º veículo. O veto da IA continua valendo. +1 teste.
- 28/12/2026: [motor] evitar imagem fora do assunto. Pedido do Igor. Foto genérica sem conferência saiu: sem imagem aprovada, a cena vira cartão de texto. Imagem de IA também só entra conferida. Novo robo/temas.js + assets/temas.json: acervo aprovado a olho por tema, achado pelas palavras da notícia; prédio do Brasil não entra em notícia de fora. Vale com a conferência fora do ar. Imagem usada descansa 5 dias (config descanso_imagens_dias) e a recusada numa pauta (editor ou "cena N: ...") não volta em nenhuma; as do acervo saem com 2 recusas. O roteiro agora diz imagem_mostra e imagem_evita, e a conferência reprova pelo que não pode aparecer. Falta ver com o Gemini de verdade.
- 28/12/2026: [motor] aberturas, fundo dos cartões e teste do vídeo curto. Pedido do Igor. Abertura: a imagem chega com impulso e a 2ª entra a 1,5 s (config abertura_corte_seg); se a 1ª notícia é cartão, a abertura mostra a foto e o cartão vem depois. O título da abertura tem que dar para entender sem som. Cartões ganham atrás uma foto do acervo aprovado por tema, escurecida (config cartao_com_fundo). Vídeo que o editor mandou refazer sai com o cartão liso. Teste do vídeo curto (config teste_curto): por 14 dias, 1 das 2 edições do dia sai com 1 notícia em 20 a 30 s, alternando manhã e noite. Com notícia pedida pelo /pauta, sai o giro normal. O placar curto × completo vem no relatório de métricas. Em 29/12/2026 entrou com o teste do vídeo curto DESLIGADO (`teste_curto.ativo: false`), até o Igor decidir.

## 28/12/2026 — [motor] voz sem áudio e quadro preto (conserto de 25/12 trazido para a versão de hoje)
- O Gemini às vezes responde "ok" sem áudio, e o vídeo saía com a voz de reserva à toa: `voz.js` pede mais 1 vez antes. Vale para todo vídeo.
- Vídeo longo em tela cheia (hoje desligado): fotos de ensaio antes da primeira, para não abrir com 1 quadro preto.
- Resumo da semana: `semana.semPromessaVazia` troca abertura, capa, título e descrição que citem notícia que ficou de fora (o VARzeiro prometeu Neymar).
- Falta ver no Actions: o quadro preto só aparece lá.
## 29/12/2026 — Redator final: a última leitura do texto antes da voz **[motor]**
- Pedido do Igor: um passo de redator/editor final em todos os canais, para prevenir erro. O editor apontava o defeito, mas quem consertava era a reescrita do roteiro inteiro; se o defeito voltava, saía com "ficou assim". Foi ao ar, no E Você?, "Agora e com voce", sem nenhum acento.
- `robo/redator.js` (igual nos 5 canais): 1) limpeza pelo código (acento que falta, palavra dobrada, pontuação), que roda também logo antes de gravar a voz (pega placar, história e ajuste à mão); 2) 1 pedido à IA por pauta, que devolve só o trecho errado e o certo. O código recusa correção que mexa em número, nome, negação ou "segundo/investigado", e desfaz a que cria alerta.
- O que contradiz os fatos volta para o editor: 1 chance de corrigir; insistiu, vale a regra de sempre (corta ou descarta).
- Fica gravado em `pauta.redator` o que ele mudou, recusou e barrou. IA fora do ar: vale a limpeza do código. Desliga em `config.yml → redator_final`. Testes em `robo/teste-redator.js`.

## 29/12/2026 — [motor] legenda na hora da fala
- O Igor viu no E Você? (E261229-1): legenda fora da voz. O corte entre os trechos caía na pausinha de uma vírgula, e a 1ª palavra de um trecho ia parar no anterior. `voz.escolherCortes`: a pausa comprida vale mais que a mais perto, sem saltar para uma longe.
- A hora de cada palavra era calculada pelo tamanho dela (erro típico de 0,2 s, até 1 s). Agora o faster-whisper (grátis, no próprio servidor) escuta cada trecho: `robo/palavras.js` + `ferramentas/palavras.py`. O texto na tela segue sendo o do roteiro.
- Falhou o faster-whisper: usa as pausas do áudio (`sincronia.js`), e o vídeo sai igual. +2 testes. Falta ver o primeiro vídeo no Actions.
- O vídeo longo em tela cheia (`robo/longo`, desligado) continua com as pausas.

## 31/12/2026 — legendas sem aviso de IA
- Pedido do Igor: saiu "Vídeo narrado por IA" das legendas de todas as redes e do resumo da semana. Ficam a checagem, as fontes e os créditos.
- A marcação oficial de IA continua ligada no TikTok e no YouTube. No Instagram e no Facebook o robô não manda marcação: a frase era o único aviso.

## 31/12/2026 — voz, montagem e publicação vêm da fábrica (teste de 3 dias)
- `voz.js`, `video.js`, `meta.js`, `buffer.js` e `youtube_envio.js` viraram ligações: o código mora na fábrica (pasta `robos/`). Aqui fica só o que é do Giro 60 (nome, segredos, categoria, estilo da voz, legenda).
- Conferido sem publicar nada: 156 testes e 35 situações com internet simulada, código antigo contra novo, tudo igual (o MP4 montado saiu idêntico).
- **Teste:** 31/12/2026 a 02/01/2027. Olhar em cada edição: voz, volume, legenda e o post nas 4 redes. Só depois os outros canais.
- **Se der problema:** desfazer o PR desta mudança (botão "Revert" no GitHub). Volta tudo como era; não precisa mexer na fábrica.

## 31/12/2026 — tela dos vídeos longos sem "narração por IA"
- Pedido do Igor: a frase saiu da tela dos vídeos longos, como já tinha saído das legendas. A marcação oficial de IA do YouTube continua ligada.

## 31/12/2026 — tela sem "Imagem gerada por IA"
- Pedido do Igor: a imagem de IA agora mostra "Imagem ilustrativa".
- O revisor não cobra mais a frase: agora o código conta a ele em que notícias há imagem de IA, e rosto que parece real nelas continua barrado.
- A marcação oficial de IA continua ligada no TikTok e no YouTube. No Instagram e no Facebook não há mais aviso de IA nenhum vindo do robô.
