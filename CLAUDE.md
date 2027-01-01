# FieldIQ app — regras para o Claude

- Responder sempre em português de Portugal.
- Antes de cada push para `main`: `python3 tests/correr.py`. Se falhar, não publicar (ver `tests/LEIA-ME.md`).
- Em cada alteração aos ficheiros da app, subir `VERSAO` em `sw.js` (fazer `git pull` primeiro: outras sessões também a sobem).
- Alterações visuais: aplicar nas duas apps (jogador `index.html` e gestão `gestao.html`), em PC e telemóvel.
- Tudo o que o cliente vê tem de aparecer em "Ver como o cliente" na gestão.
- Repositório público: só dados fictícios. Nunca pedir nem escrever palavras-passe, chaves secretas ou dados de pagamento.
