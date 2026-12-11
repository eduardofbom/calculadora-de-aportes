# Sprint 2026-W51 — Carteira de investimentos

| Campo | Registro |
| --- | --- |
| Status | Aprovado em 11/12/2026 |
| Semana ISO proposta | 14 a 20 de dezembro de 2026. A janela identifica a sprint e não estabelece prazo de entrega. |
| Capacidade | Planejar sem estimativa de capacidade, conforme decisão do responsável pelo produto. Sem compromisso de quantidade de entregas na semana. |
| Base inspecionada | Branch `feat/calculadora-de-aportes`, commit `81f38dd`, árvore limpa antes deste documento. |
| Responsáveis e IDs | A definir na aprovação ou triagem. A busca por issues de carteira no repositório não retornou correspondências. |

## Objetivo da sprint

Permitir que uma pessoa entre com sua conta Google e acompanhe uma carteira privada de ações e FIIs, com posições reconstruídas dos seus lançamentos e identificação clara da data e da cobertura das cotações. A meta fica demonstrada quando a pessoa cadastra uma posição inicial ou primeira compra, registra uma movimentação posterior e confere a posição e os valores em uma nova sessão.

## Contexto e evidências

A calculadora atual é pública, consulta cotações por ação explícita e guarda a simulação no navegador. O dashboard acrescenta um espaço autenticado para persistir a carteira e acompanhar posições e histórico. A última cotação do dashboard vem da brapi, a mesma fonte da calculadora. O repositório já contém scripts de build, lint, testes unitários e testes com Playwright, além do registro da entrega anterior. [Planejamento da calculadora](../../planejamento-calculadora-de-aportes.md) · [Investigação anterior](../01/investigations/CALC-01.md) · [Validação anterior](../01/implementations/CALC-01.md)

O repositório não contém `AGENTS.md` aplicável, template de planejamento, relatório de fechamento ou retrospectiva versionados para a sprint anterior. Este documento segue a estrutura da skill local. [SEW Planning](../../../.agents/skills/sew-planning/SKILL.md)

## Decisões confirmadas nas entrevistas

### Acesso e lançamentos

- A calculadora é a entrada pública. No canto superior direito, **Entrar com Google** inicia o fluxo único de cadastro ou login. Com sessão ativa, o botão vira **Minha carteira**. No dashboard, **Calculadora** permite voltar sem encerrar a sessão.
- Cada conta Google tem uma carteira pessoal privada. Compras e vendas registram data, ativo, quantidade e preço unitário. As posições e os preços médios são derivados dos lançamentos.
- Quem já investe pode registrar uma posição inicial por ativo com data de referência, quantidade e preço médio. O painel indica que o histórico anterior à referência está incompleto, inclusive ao calcular proventos.
- Desdobramentos, grupamentos e bonificações são registrados manualmente. A regra de cada evento deve definir como ajustar quantidade e custo.

### Cotações, proventos e métricas

- Atualizar os ativos da carteira **uma vez por dia de pregão, após o fechamento**. Guardar a última cotação e um registro diário por ativo. O dashboard exibe a data da última cotação disponível. Uma execução repetida não deve duplicar o registro diário.
- Se uma cotação falhar, preservar o último preço conhecido e sinalizar desatualização no resumo e no ativo afetado. Se ainda não existir preço, indicar indisponibilidade no ativo e marcar os totais afetados como parciais.
- Buscar dividendos, JCP e rendimentos automaticamente, estimando o direito pela posição na data-com. Somar somente eventos verificáveis, sinalizar cobertura parcial e permitir registrar manualmente um evento ausente. Separar os pagamentos futuros anunciados dos valores estimados para pagamentos cuja data já passou. O dashboard não confirma crédito em corretora.
- Exibir por ativo quantidade, preço médio, última cotação, variação em relação ao preço médio, rentabilidade de proventos, saldo ao custo, participação na carteira e P/VP. **Saldo ao custo** é quantidade × preço médio. **Valor de mercado** é quantidade × última cotação disponível. **Rentabilidade de proventos** mede o retorno em dinheiro sobre o custo das unidades que deram direito ao pagamento e aparece separada da variação de preço.
- Mostrar evolução diária do valor de mercado e diversificação por ticker, classe e setor das ações ou segmento dos FIIs, com base no valor de mercado. A ausência de classificação ou P/VP deve ficar visível. A nomenclatura e o tratamento desses casos entram na aprovação das métricas.

### UX/UI

- O resumo vem primeiro, com valor de mercado, saldo ao custo, variação e proventos. No computador, gráficos ao lado da lista. No celular, gráficos antes da lista, nas abas **Evolução** e **Diversificação**, com **Evolução** aberta por padrão.
- No celular, cada linha exibe ticker, quantidade, preço médio e última cotação. Ao clicar ou tocar em um ativo, abrir o modal no resumo da posição, com o valor de mercado, saldo ao custo, variação, participação, rentabilidade de proventos e P/VP. **Operações** e **Proventos** ficam em abas do modal.
- **Novo lançamento** aparece no topo. O atalho do modal abre o mesmo formulário com o ticker preenchido. A carteira vazia mostra **Cadastrar posição inicial** e **Registrar primeira compra**.
- Manter o fundo creme, o verde-sálvia e a tipografia da calculadora. Usar uma paleta de gráficos com contraste suficiente para distinguir categorias, junto a rótulos ou legendas.

## Seleção, prioridades e sequência

A tabela indica sequência e complexidade relativa com base nas dependências conhecidas. Datas de entrega, estimativas de esforço, responsáveis e IDs permanecem em aberto. Reservar tempo para revisão independente, integração, correções operacionais e fechamento antes de comprometer capacidade de implementação.

| Ordem e seleção proposta | Tarefa candidata e resultado | Investigação | Dependências e sinal de aceite |
| --- | --- | --- | --- |
| 1 · Prioridade inicial | **Acesso e carteira privada.** Entrada pelo Google, retorno à calculadora e acesso persistente a uma carteira pessoal por conta. | Nível 2. Sessão, identidade, persistência e isolamento de dados. | Credenciais Google, origem de produção e prévia, persistência e política de sessão. Duas contas independentes não conseguem ler ou alterar dados uma da outra. |
| 2 · Prioridade inicial | **Lançamentos e posições.** Posição inicial, compras, vendas e eventos manuais alimentam quantidade, preço médio e custo. | Nível 2. Consistência do histórico e regras de cálculo. | Acesso privado e aprovação das regras contábeis. Reproduzir uma sequência de operações e eventos e conferir a posição ao reabrir a carteira. |
| 3 · Prioridade inicial | **Cotação diária e painel básico.** Registrar preços pós-pregão e mostrar posição, preço, variação e estado dos dados. | Nível 2. Integração, agendamento, persistência e operação. | Contrato brapi e agendamento viável na hospedagem. Reexecução sem duplicatas, recuperação de falhas e painel utilizável com dados parciais. |
| 4 · Próximo bloco da versão | **Evolução, diversificação e detalhes.** Entregar gráficos, P/VP e modal conforme as decisões de UX/UI. | Nível 2. Histórico, classificação, cálculo e estados da interface. | Blocos 2 e 3 e disponibilidade de fundamentos. Métricas e layout conferidos com uma carteira de ações e FIIs. |
| 5 · Próximo bloco da versão | **Proventos e rentabilidade.** Cobertura automática, complementos manuais e rendimento estimado por posição na data-com. | Nível 2. Cobertura de fontes, deduplicação e precisão histórica. | Prova de cobertura e condições de uso dos dados, identidade dos ativos e histórico consistente. Eventos futuros, ausentes, duplicados e com datas incompletas têm tratamento observável. |

A investigação de fontes de proventos, P/VP e classificação pode começar após a aprovação do plano, em paralelo com a análise de identidade e cotações. A implementação completa dos blocos 4 e 5 só entra no compromisso de uma sprint depois da avaliação de capacidade e dependências. Eles continuam no escopo da versão. A sprint de entrega desses blocos fica a definir.

## Fora do escopo da versão

- Múltiplas carteiras e painel consolidado, importação de CSV e integração com corretoras.
- Operar compra ou venda em nome da pessoa, recomendação de investimento e metas de alocação.
- Aplicação automática de eventos societários e gráfico de cotação intradiária.

## Riscos e decisões para investigação

| Tema | Evidência e decisão necessária |
| --- | --- |
| Fonte e custos de cotação | A brapi anuncia 1.000 requisições por mês e um ativo por chamada no plano gratuito. Cinco tickers consultados em 22 pregões consomem cerca de 110 chamadas, sem contar buscas, falhas ou outras consultas. Avaliar reaproveitamento de uma cotação por ticker entre carteiras, cota compartilhada com a calculadora, política de falhas, calendário de pregão e disponibilidade do agendamento pós-fechamento na Vercel. [Planos brapi](https://brapi.dev/pricing) |
| Proventos gratuitos | O teste público retornou dados para PETR4 e MXRF11. O plano gratuito anuncia até um ano de dividendos de ações, e a rota de FIIs exige Pro fora dos tickers de sandbox. Investigar os comunicados públicos da CVM e do Fundos.NET para complementar a cobertura e confirmar termos, completude, datas e valor bruto por unidade sem ajuste. Confirmar se uma fonte gratuita consegue cobrir a meta. [Ações na brapi](https://brapi.dev/docs/acoes/dividendos) · [FIIs na brapi](https://brapi.dev/docs/fiis/dividendos) · [CVM](https://dados.cvm.gov.br/dataset/cia_aberta-doc-ipe) · [Fundos.NET](https://fnet.bmfbovespa.com.br/fnet/publico/abrirGerenciadorDocumentosCVM) |
| Histórico e custo | Definir tratamento de taxas, arredondamento, ordem de eventos na mesma data, vendas maiores que a posição, correções retroativas e o custo de bonificações e frações de grupamentos. Validar como reconstruir patrimônio diário após alterações ou quando falta preço histórico. |
| Rentabilidade e proventos | Definir período e denominador para múltiplos eventos com posições diferentes, valores brutos ou líquidos e tratamento de amortizações. Confirmar como datas ausentes ou aproximadas afetam o cálculo. Definir reconciliação entre evento manual e evento automático encontrado depois, evitando dupla contagem. |
| P/VP e categorias | Confirmar fonte, cobertura por classe e data-base do P/VP e dos setores ou segmentos. Uma métrica sem dado de referência deve aparecer como indisponível. Avaliar uma categoria **Sem classificação** para evitar que parte da carteira suma da visão de diversificação. |
| Privacidade e operação | Definir persistência, isolamento por conta, sessão, recuperação e política de exclusão antes de guardar dados pessoais e financeiros. Validar credenciais OAuth por ambiente e acesso ao agendamento. Proteger os dados da carteira e as credenciais no servidor. |

## Aceite e evidências da versão

| Área | Resultado verificável |
| --- | --- |
| Entrada e sessão | Em sessão anônima, a calculadora oferece **Entrar com Google** e a rota privada exige login. Após entrar, a conta abre sua única carteira, retorna à calculadora com a sessão ativa e vê **Minha carteira**. Com duas contas de teste, validar o isolamento de leitura e escrita. |
| Posições | Com posição inicial, compras, venda e evento societário, as quantidades e o custo batem com exemplos aprovados. Os lançamentos persistem após sair e entrar. A posição inicial mostra a limitação histórica anterior à data de referência. |
| Preços e histórico | Executar uma rodada pós-pregão controlada e verificar um registro diário por ticker. Reexecutar sem duplicar. Simular falha parcial e verificar que cotações anteriores permanecem, que a data é visível e que a posição sem preço deixa o total sinalizado como parcial. |
| Métricas e diversificação | Para 10 unidades com preço médio de R$ 20,00 e última cotação de R$ 25,00, conferir R$ 200,00 de saldo ao custo, R$ 250,00 de valor de mercado e variação de +25%. Conferir pesos por valor de mercado, divisões por classe e setor ou segmento e P/VP com e sem dado disponível. |
| Proventos | Com histórico suficiente, conferir o valor por unidade multiplicado pela posição na data-com. Alterar a posição depois da data-com e confirmar que o direito não muda. Verificar a distinção entre evento futuro, valor estimado e ausência de cobertura. Registrar manualmente uma lacuna e conferir que o mesmo evento, se encontrado depois, não é somado em duplicidade. |
| Experiência | Conferir ordem do conteúdo em celular e computador, abas, modal com navegação por teclado, tela vazia, avisos visíveis e os dois pontos de entrada do formulário. Reexecutar o fluxo público da calculadora e sua exportação em PNG como regressão. |

Scripts existentes em `package.json` para a etapa de validação: `npm test`, `npm run lint`, `npm run build` e, após o build, `npm run test:e2e` com Chromium disponível. Prever testes de integração com duas contas e com respostas de mercado controladas. Validar OAuth, consulta real e agendamento em ambiente autorizado com credenciais de teste. Nenhum teste de implementação foi executado nesta etapa de planejamento.

## Aprovação e handoff

Objetivo, escopo, sequência e critérios de aceite aprovados. A [investigação técnica da carteira](investigations/carteira.md) propõe a identificação do primeiro incremento e registra as decisões para aprovação antes do desenvolvimento.
