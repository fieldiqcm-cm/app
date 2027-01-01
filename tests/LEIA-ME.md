# Testes automáticos da FieldIQ

**Regra (Cristiano, 01/01/2027): antes de cada publicação (push para `main`), correr os testes. Se algum falhar, não publicar: corrigir primeiro.**

```
pip install playwright && playwright install chromium   # só da primeira vez
python3 tests/correr.py          # PC e telemóvel (~1 min)
python3 tests/correr.py --so pc  # só PC
```

- Usam só o modo de exemplo (sem Supabase, sem dados reais, nada sai para a internet).
- Um passo falha se: houver um erro do código, aparecer a caixa vermelha de erro, ou o passo não fizer o que deve (ex.: "Guardar" não gravar).
- O GitHub também os corre sozinho a cada publicação (separador Actions). Se falharem, o GitHub manda um email.

## O que testam (jogador e gestão, em PC e telemóvel)
- Gestão: entrar; todas as páginas; fichas e separadores; nova sessão e Guardar (com e sem pack); melhores momentos (formato, pagamento, estado, link da Drive, Guardar e avisar, com e sem pack); Publicar versão 2; Finanças com os vídeos; Agenda (marcar e apagar); receber o pedido de revisão do jogador.
- Jogador: entrar; todos os ecrãs; desafio da semana; enviar dúvida; propor dia e hora da sessão; revisão do vídeo da Drive com minuto escrito.

## Quando se acrescenta uma funcionalidade
Acrescentar um passo em `tests/correr.py` (função `suite`) que a use como o Cristiano ou o jogador a usariam.
