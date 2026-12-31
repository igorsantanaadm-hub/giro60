# CLAUDE.md — Robô Giro 60

## O que é este repositório
Robô que produz **2 giros de notícias por dia** (manhã e noite) para o canal **Giro 60**: um vídeo vertical de ~60 s
com 3 a 5 notícias, na ordem de impacto, narrado por IA, com fotos ilustrativas de banco de imagens.
**Checagem do viral (15/12/2026, em teste):** 3º vídeo, só terça, quinta e sábado às 12h30 (`config.yml → viral`): UM assunto
que está circulando, em 4 capítulos (O susto, A explicação, Até onde vai, O que muda), 70 a 110 s, com as agências de
checagem como fonte extra. Mesma checagem do giro; boato de briga política fica de fora; boato nunca é dito como fato.
**Resumo da semana (16/12/2026, veio do VARzeiro):** todo domingo às 11h17, um vídeo LONGO e DEITADO (16:9, 4 a 9 min) para o
YouTube com as notícias que foram ao ar nos giros da semana (`robo/semana.js`, `robo/horizontal.js`, `semana.yml`).
Sobe direto pela API do YouTube (`robo/youtube_envio.js`; o Buffer só publica Shorts).
Publica no Instagram e no Facebook (API da Meta) e no YouTube e no TikTok (Buffer). Quem aprova é o **editor**
(agente revisor, `robo/revisor.js`); o Igor só recebe os avisos no Telegram.

Nasceu de dois robôs irmãos: o **motor** (Telegram, cliques, Cloudflare, produção, voz, Meta, Buffer) é do
**Sabia Não?**; a **coleta e a checagem de notícias** são do **Jararaca**. O que vale para os três leva **[motor]** no diário.

Documentos: `docs/configurar.md` (contas e segredos), `docs/meta.md` (Meta e Cloudflare), `docs/custos.md` (cotas).

## Quem é o dono
Igor: pouca experiência com programação, constrói com IA. Portanto:
- Explique em português simples o que vai fazer **antes** de fazer, e o que ele precisa clicar, passo a passo.
- Código simples, com comentários em português. Prefira 1 arquivo claro a 5 abstrações.
- Antes de adicionar **qualquer serviço, conta ou dependência nova**, pergunte e diga se tem custo ou limite grátis.

## Regras que não se quebram
1. **Custo zero.** Nada que exija cartão de crédito. Cotas em `docs/custos.md` (várias são somadas com os outros robôs).
2. **Sem risco para as contas e grátis** (revisto em 28/11/2026). Publicar só pelas APIs oficiais (Meta, Buffer). Ler dado público
   (RSS, Google News, página de matéria) pode, mesmo sem API. Nunca robô que imita gente para postar, seguir ou curtir.
3. **IA da operação: qualquer uma, desde que grátis** (revisto em 28/11/2026). Hoje: Gemini (texto e voz), Cloudflare (imagem)
   e **Groq de reserva** (01/12/2026): se o Gemini falhar de vez, a mesma pergunta vai para o Groq (`servicos.js → groq`).
4. **Segredos só no GitHub Secrets.** Nunca em arquivo, log ou commit. Nunca imprima variáveis de ambiente.
5. **Testes rodam sem chaves nem internet** (`npm test`). Todo workflow roda os testes antes; se falhar, o robô não roda.
6. **Aprovação pelo agente revisor** (revisto em 30/11/2026; antes: "nada sem aprovação humana"). O `robo/revisor.js` aprova pauta
   e vídeo (ele ASSISTE o vídeo pelo Gemini; reserva: Groq olha quadros) e agenda no horário da edição; quem decide é o código
   (`decidirPauta`/`decidirVideo`), a IA só aponta problemas. Revisto em 01/12/2026: em `revisor: sozinho` **nunca espera o Igor**.
   **Na dúvida, fica de fora**: notícia com problema de conteúdo que a correção não resolve é cortada; imagem que não
   combina sai (fundo da editoria). **O giro tem que sair**: faltando notícia, o robô volta a procurar (rodadas extras,
   repescagens, novo giro se o editor descartar); a checagem nunca afrouxa. Freio de emergência: `revisor: desligado`.
7. **Notícia estraga.** Cada giro tem `vence_em` (config `validade_horas`); depois disso o robô não produz nem publica.

## Redator final (29/12/2026)
`robo/redator.js` (igual nos 5 canais, testes em `robo/teste-redator.js`): última leitura do texto antes da voz ou da arte. Limpeza pelo código + 1 pedido
à IA, que devolve só trechos. O código recusa troca de número, nome, negação ou ressalva; o que contradiz os fatos volta para o editor (`revisor.js`).
Mudou aqui? Leve o mesmo arquivo para os outros canais (`[motor]`). Desliga em `config.yml` → `redator_final`.

## Linha editorial (checada por código, não só por prompt)
- **Factual e sem tomar lado, com linguagem que prende** (decisão de 25/11/2026: objetivo é crescer seguidores, público
  brasileiro geral). Frases de impacto ("isso mexe no seu bolso") só quando a checagem sustenta. Sem opinião, ironia,
  torcida ou adjetivo de valor (lista em `palavras_proibidas`).
- Abertura: 1 fato só, o mais forte, até 9 palavras (nunca lista). De 3 a 5 notícias na ordem de impacto, 30 a 75 s.
  Séries: manhã = "Giro da manhã", noite = "Resumo do dia". No máximo 1 notícia de violência por giro.
- **Nunca imputar crime sem condenação**: "investigado", "suspeito", "acusado de".
- Cada notícia: fato central confirmado por **2 veículos independentes** ou **1 fonte oficial** (.gov.br, .leg.br, .jus.br…).
  Texto de agência republicado em vários sites conta como 1 veículo (`regras.js → aplicarRegras`).
- Imagens: foto da matéria (agências públicas), fotos livres (Openverse, Wikimedia) e de banco, todas conferidas por IA contra a notícia. Na tela vai só o aviso curto ("Imagem ilustrativa", "Vídeo ilustrativo"); autor e licença vão na legenda das redes, linha "Imagens:" (revisto em 18/12/2026); política e economia usam cartão de texto+número (`cartoes` no config.yml). **Imagem gerada por IA é permitida** (decisão do Igor
  em 28/11/2026, revogando a regra anterior), desde que **marcada na tela como "Imagem gerada por IA"** e com a marcação de IA
  ligada nas redes (YouTube, TikTok e Meta exigem rótulo em conteúdo realista sintético). Rosto de pessoa real: **foto real** com licença que permite o uso
  pode (revisto em 28/11/2026); **gerado por IA, nunca** (deepfake: as plataformas punem).
- Legenda da narração palavra por palavra (a palavra falada acende) e telas animadas (decisão de 28/11/2026).
- Números por extenso na fala, em algarismos na tela. Fechamento fixo no código (`FECHAMENTO_FALA`).
- Legenda sempre com os veículos de cada notícia e o aviso de IA (montada por código em `legendaRede`).

## Arquitetura
- **GitHub Actions** faz tudo: `pautas.yml` (5h37 e 15h37 + repescagens), `cliques.yml`, `producao.yml`, `rotina.yml`,
  `recepcao.yml`, e os testes manuais (`teste.yml`, `meta.yml`, `buffer.yml`, `amostra_voz.yml`).
- **Telegram** é a interface; a **recepção na Cloudflare** (`cloudflare/`) acorda o robô na hora do clique e do agendamento.
- **Estado em arquivos no repo**, gravados pelo workflow: `pautas/<id>.json` (um giro), `dados/temas.jsonl`
  (cada manchete usada ou barrada, e por quê), `dados/noticias.jsonl` (o que foi ao ar, com fontes), `dados/videos.jsonl`.
- **MP4 nunca no repo**: artefato do Actions (7 dias) + cópia no Telegram.
- Node 22, `js-yaml` e `playwright-core` (Chrome do servidor). FFmpeg e Kokoro só na produção.

## Fluxo de um giro
`pautas.js`: RSS (rodízio entre feeds) → filtro de não-notícia e assunto repetido → triagem pela IA (nota, assunto,
editoria) → checagem uma a uma (Tavily + Gemini + `aplicarRegras`) até juntar 5 → `escolherNoticias` (máx. 2 por
editoria) → roteiro (1 cena por notícia) → travas + revisão → agente revisor (corrige até 2×, aprova ou chama o Igor) → Telegram.
`cliques.js`: ✅ Aprovar → `producao.js` (voz, fotos, telas, FFmpeg) → vídeo no Telegram → ✅ Aprovar vídeo →
📤 Publicar agora ou 🕗 Agendar (📅 = horário da edição).

## Estoque de reserva (22/12/2026: `robo/reserva.js`, `robo/atemporal.js`, `reserva_temas.yml`, `reserva.yml`)
Uma vez por dia, se há menos de 3 guardados, faz um vídeo que não envelhece ("Giro explica", 1 tema em 4 partes), com a mesma checagem,
editor e produção do giro. Fica guardado (`reserva: true`) e só sai se, 90 min depois do horário (7h30 e 18h30), nada saiu nem está agendado.

## Fluxo do resumo da semana (`robo/semana.js`)
Giros (manhã e noite; o viral fica de fora) com status `video_aprovado`/`agendada`/`publicado` dos últimos 7 dias → uma notícia
por cena, sem repetir assunto (fica a mais nova; ~30 por semana) → a IA escolhe de 8 a 10 e escreve a fala longa e o título do
capítulo (a TELA é a do giro, já conferida) → travas + revisão (a mesma do giro); problema grave → reescreve 1 vez → o que sobrar
no capítulo é cortado → `producao.produzir` faz as cenas em pé (narração em partes) → `horizontal.js` põe a cena à esquerda e um
painel de capítulos à direita (1920×1080) e faz a capa → YouTube (público, marcado como IA, categoria 25) só se tudo estiver
limpo e os segredos existirem; senão, Telegram + artefato para subir à mão. Registro em `semana/S<AAMMDD>.json`.

**Tela cheia (25/12/2026, em teste, `semana.montagem: palco`):** `robo/longo/longo.js` desenha o vídeo longo já deitado, com cenas criadas pela IA. `canal.js` guarda cores,
regras e o cartão deste canal; `longo.js` é igual nos 3 robôs; `palco-kit`, `palco-receita` e `diretor` são cópias da fábrica (mude lá e copie).

## Peças da fábrica (fase 1, 25/12/2026)
`robo/{cotas,aviso,youtube,fabrica,estilos}.js` e, desde 31/12/2026 (fase 2, em teste até 02/01/2027), `robo/{voz,video,meta,buffer,youtube_envio}.js` são só ligações: o código mora em `github.com/igorsantanaadm-hub/fabrica`, pasta `robos/`
(com `encena/` e `papel3d/`), e o `npm ci` baixa a versão presa ao commit do `package.json`. Para mudar uma peça, leia o `robos/README.md` de lá.

## Convenções
- Fuso `America/Sao_Paulo`. Cron em UTC e **fora da hora cheia**.
- IDs: `G<AAMMDD>-<n>` (ex.: `G261124-1`).
- Edições e horários em `config.yml → edicoes`; se mudar, mude também o cron do `pautas.yml`.
- Erros: avisar no Telegram com o nome do passo. Nunca falhar em silêncio.
- **Quem guarda é o código, não a IA.**

## Diário de bordo (obrigatório)
Ao terminar cada tarefa: acrescente em `docs/diario.md` data, o que foi feito, decisões e problemas (máximo 5 linhas).
Mensagens de commit em português, explicando o porquê. Serviço novo → anotar em `docs/custos.md`.
