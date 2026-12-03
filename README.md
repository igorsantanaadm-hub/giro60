# 📰 Robô Giro 60

As notícias que importam em 60 segundos, duas vezes por dia, checadas em 2 veículos.

1. **5h37 e 15h37** — o robô lê os jornais (RSS e Google News), a IA escolhe as notícias de interesse público
   e cada uma é checada em 2 veículos independentes (ou fonte oficial).
2. As 5 que passam viram um roteiro de ~60 s, neutro, como telejornal, e chegam no **Telegram** para você aprovar.
3. Aprovado, o robô grava a narração, busca fotos ilustrativas, monta o vídeo e manda para você conferir.
4. Vídeo aprovado → **📤 Publicar agora** ou **🕗 Agendar** no horário da edição (7h30 e 18h30):
   Instagram e Facebook pela Meta, YouTube e TikTok pelo Buffer.

**Notícia sob encomenda:** mande `/pauta <notícia>` no Telegram (ou rode "Notícia sob encomenda" na aba Actions).
O robô busca e checa na hora, pelo mesmo caminho das outras notícias; se passar, ela entra obrigatoriamente no
próximo giro (vale 24 h); se não passar, ele diz o motivo.

Para ligar: `docs/configurar.md`. Regras e arquitetura: `CLAUDE.md`. Cotas grátis: `docs/custos.md`.

Testes (sem internet e sem chaves): `npm test`.
