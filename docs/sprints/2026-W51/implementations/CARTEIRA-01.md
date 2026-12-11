# Implementação — CARTEIRA-01

| Campo | Registro |
| --- | --- |
| Branch | `feat/carteira-investimentos`, criada a partir de `origin/main` no commit `81f38ddb9e395d796c4472201d67ccd128730b77` |
| Escopo | Acesso privado, lançamentos e cotação diária do dashboard |
| Revisão | Para revisão independente |
| Contrato | [Planejamento aprovado](../planning.md) · [Investigação aprovada](../investigations/carteira.md) |

## Entrega

- `app/auth/`, `lib/supabase/` e `proxy.ts` integram Google via Supabase Auth e mantêm a sessão nas navegações. A calculadora pública oferece **Entrar com Google** e **Minha carteira**. A carteira oferece retorno à calculadora e saída da conta.
- `app/carteira/` apresenta resumo de mercado, custo, variação e avisos, lista com quantidade e preços, modal com resumo e histórico, busca no catálogo e formulários de posição inicial, compra, venda, bonificação, desdobramento e grupamento.
- `supabase/migrations/` adiciona contas, instrumentos, operações e posições, calendário, preços e controle de execução. RLS e os privilégios do PostgreSQL isolam contas e exigem identidade Google verificada. Uma função transacional com proprietário derivado de `auth.uid()` valida a sequência e recalcula a posição, inclusive em alterações e exclusões. O bloqueio da carteira serializa gravações concorrentes. A função privilegiada fica em schema não exposto.
- `app/api/cron/portfolio/` e `vercel.json` configuram a janela de cotação após as 19h de Brasília, em dias de semana com pregão cadastrado. O job protege o disparo e evita duplicatas por ativo e pregão. O orçamento de 800 tentativas do dashboard por mês reserva margem para o restante da aplicação. A API pública da calculadora mantém seu fluxo e não participa desse contador persistente.
- Ativos com cotações ausentes ou antigas têm avisos no resumo e na linha. A carteira lê o último preço válido. Evolução, diversificação detalhada, P/VP e proventos permanecem na etapa seguinte, conforme o plano.

## Configuração de teste e produção

| Variável | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave publicável da API |
| `PORTFOLIO_ORIGIN` | Origem canônica do app no ambiente, incluindo esquema. Deve coincidir com o domínio usado para entrar. |
| `SUPABASE_SECRET_KEY` | Chave secreta de servidor para o job. Nunca usar prefixo `NEXT_PUBLIC_`. |
| `BRAPI_TOKEN` | Token da brapi já usado pela calculadora |
| `CRON_SECRET` | Segredo aleatório de servidor para autenticar a invocação da Vercel |
| `PORTFOLIO_BRAPI_ENABLED` | Manter `false` ou ausente. Definir `true` depois de confirmar que a licença cobre armazenamento e exibição no dashboard. |

1. Aplicar a migration primeiro em um projeto Supabase de teste. No Google Cloud, autorizar o callback exibido pelo provedor Google no Supabase. No Supabase, habilitar apenas Google no projeto da carteira, manter logins anônimos e outros métodos de inscrição desativados e autorizar `PORTFOLIO_ORIGIN/auth/callback` conforme a origem escolhida. Guardar o client secret do Google no painel do Supabase.
2. Antes de habilitar a carteira no ambiente final, preencher `portfolio_instruments` com o catálogo aprovado de ações e FIIs (ticker, nome e classe `stock` ou `fii`) e `portfolio_trading_days` com o calendário oficial de pregões, incluindo datas futuras. Ambos são dados operacionais mantidos pelo operador. A ausência de ticker impede lançamentos para esse ativo e o fim do horizonte do calendário gera falha operacional no job. [Calendário da B3](https://www.b3.com.br/pt_br/solucoes/plataformas/puma-trading-system/para-participantes-e-traders/calendario-de-negociacao/feriados/)
3. Usar duas contas Google de teste para verificar login, retorno, isolamento e saída. Com a licença confirmada e o token configurado, verificar uma ação e um FII no job e conferir as datas. O cron da Vercel é automático apenas em produção. O retorno de coleta parcial ou indisponível deve ser acompanhado nos registros do ambiente.
4. Para recuperar falhas no mesmo pregão, executar novamente a rotina pelo mecanismo autorizado da hospedagem. Ela pula os ativos já gravados e mantém as cotações anteriores. Não existe preenchimento automático de um pregão perdido na entrega atual.

## Notas de escopo

- Grupamentos com fração ainda exigem a decisão sobre liquidação registrada na investigação. O fluxo rejeita o lançamento fracionário sem alterar o histórico. Bonificações exigem custo unitário informado no lançamento.
- O calendário e o catálogo dependem de carga administrativa inicial. A rotina tem um limite de tempo operacional e deixa itens restantes para reprocessamento. A verificação da licença da brapi, do OAuth real, da migration no projeto hospedado, dos advisors do projeto e da execução real na Vercel fica pendente de ambiente autorizado.
- O painel carrega os mil lançamentos mais recentes para edição no modal. Os lançamentos anteriores continuam no banco e no cálculo da posição. A calibração da cota entre carteira e calculadora depende de uso observado. O contador do dashboard protege somente suas próprias chamadas. O trabalho não criou projeto Supabase, conta Google ou deploy e não aplicou migrations em ambiente remoto.

## Evidências de validação

Ambiente Codex Cloud com Node.js v24.22.3, npm 11.19.1 e Chromium 156. O repositório utiliza Next.js, Node Test, PGlite e Playwright nesta entrega.

| Verificação | Evidência |
| --- | --- |
| `node --test --test-isolation=none tests/*.test.ts` | Código 0, oito testes aprovados. PostgreSQL embutido com roles distintas cobre cálculo, deduplicação, rollback de retificação inválida, RLS, bloqueio de segundo job e reserva de cota. A coleta simulada cobre ticker duplicado, cotação antiga e falha parcial. |
| `npm run build` e `npm run lint` | Ambos com código 0. Build TypeScript e ESLint concluídos. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run test:e2e` | Código 0, oito testes aprovados em desktop e celular emulado. Cobertura da calculadora pública, bloqueio da carteira para anônimos e fluxo de login e lançamentos com provedor controlado local. |
