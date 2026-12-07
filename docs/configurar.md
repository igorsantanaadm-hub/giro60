# Ligar o Giro 60 (passo a passo, uma vez só)

Tempo: cerca de 1 hora. Tudo grátis. Os segredos ficam em **GitHub → repositório giro60 → Settings →
Secrets and variables → Actions → New repository secret** (nome exatamente como está aqui, valor sem espaço no fim).

## 1. Segredos que você copia dos outros robôs (mesmo valor)

| Segredo | De onde |
|---|---|
| `GEMINI_API_KEY` | mesma chave do Sabia/Jararaca (Google AI Studio) |
| `TAVILY_API_KEY` | ⚠️ de preferência uma conta Tavily **nova**, só do Giro 60 (ver `docs/custos.md`) |
| `PEXELS_API_KEY` e `PIXABAY_API_KEY` | mesmas do Jararaca (fotos) |
| `CF_ACCOUNT_ID` e `CF_WORKERS_TOKEN` | mesmos do Sabia (Cloudflare) |
| `CF_IMAGENS_ACCOUNT_ID` e `CF_IMAGENS_TOKEN` | **opcionais** (07/12/2026): conta Cloudflare só para as imagens de IA (token com permissão Workers AI). Sem eles, usa `CF_ACCOUNT_ID`/`CF_WORKERS_TOKEN` |
| `BUFFER_API_KEY` | mesma chave do Buffer (enxerga todas as organizações da conta) |
| `GROQ_API_KEY` | reserva da IA (01/12/2026): console.groq.com → API Keys → Create API Key (grátis, sem cartão). Sem ele, o robô segue só com o Gemini |

## 2. Segredos novos, só do Giro 60

| Segredo | Como conseguir |
|---|---|
| `TELEGRAM_TOKEN` | o token do bot do Giro 60 (@BotFather → seu bot → API Token) |
| `TELEGRAM_CHAT_ID` | mande /start para o bot do Giro 60; o número é o mesmo do seu chat com os outros bots |
| `META_TOKEN` | token da **Página do Giro 60** — `docs/meta.md`, parte 1 (marque também as Páginas antigas!) |
| `GIRO_PAT` | token do GitHub só com acesso ao repositório **giro60** — `docs/meta.md`, parte 2 |
| `GIRO_WORKER_SECRET` | uma senha nova inventada, 30+ letras e números, sem espaço — `docs/meta.md`, parte 2 |

## 3. Testes, nesta ordem (aba Actions → escolher → Run workflow)

1. **Teste do Telegram** → chega "👋 Olá, sou o Robô Giro 60" com as edições 7h30 e 18h30.
2. **Teste da Meta** → chega "✅ Meta conectada" com o nome da Página **Giro 60** (se vier outra Página, o token está errado).
3. **Instalar a recepção (Cloudflare)** → no log, confira a linha **Bot: @…** com o bot **do Giro 60**.
4. **Teste do Buffer** → lista as contas conectadas. Anote o nome exato do TikTok e do YouTube do Giro 60.
   Depois, em `config.yml → buffer_auto`, escreva esses nomes e mude `buffer_manual` para `[]`.
   Enquanto estiver vazio, o robô manda o pacote manual (você sobe no Buffer e toca em "✅ Agendado no Buffer").
5. **Pautas da edição** → Run workflow: gera um giro agora (para a próxima edição) e manda no Telegram.
   Aprove para ver o primeiro vídeo. Depois do primeiro vídeo, rode **Amostras de voz** para escolher a voz.

## 4. Antes de deixar no automático
- Confira os **minutos do GitHub** (Settings → Billing → Usage): os três robôs somam no mesmo limite de 2.000/mês.
- O Instagram e a Página do Giro 60 precisam estar ligados (conta profissional).
- Na primeira publicação, confira no app se apareceu o rótulo de IA da Meta; se não, marque à mão.

## Dia a dia
- **~5h40**: chega o giro da manhã. ✅ Aprovar → o vídeo chega em uns 5 min → ✅ Aprovar vídeo → 🕗 Agendar → 📅 (7h30).
- **~15h40**: giro da noite, mesmo caminho (📅 = 18h30).
- **21h37**: resumo do dia.
- Giro não aprovado até a validade (9 h depois de criado) é descartado sozinho na prática: o robô não publica notícia velha.
