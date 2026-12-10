# Investigação técnica — CALC-01

- **Status** Aprovada em 10/12/2026
- **Nível** 2, pela integração externa, persistência local e exportação
- **Baseline** `feat/calculadora-de-aportes` no commit `3a3822b5abc14cf263208bd3259e8c3ebe8236cb`
- **Referências** [Tarefa](../tasks/CALC-01.md) · [Planejamento](../../../planejamento-calculadora-de-aportes.md)

## Situação atual e evidências

- **Verificado.** O índice Git contém `.gitignore`, `README.md` e o planejamento. A árvore estava limpa antes desta documentação e sem divergência de conteúdo em relação a `origin/main`. Não há aplicação, módulos, servidor, banco, migrações, testes, configuração de build ou template de investigação versionado. Este documento segue a estrutura da skill anexada.
- **Verificado.** Node.js v24.22.3 e npm 11.19.1 estão disponíveis no ambiente. A versão de produção e as ferramentas de teste ainda precisam ser definidas junto da stack.
- **Esperado.** Um fluxo público de simulação local. A pessoa interage com a B3 apenas por dados de mercado intermediados pela brapi. Conta de usuário, perfis, isolamento por organização e transações de banco não se aplicam ao escopo.

## Provedor e contratos observados

| Área | Evidência |
| --- | --- |
| Busca | `GET /api/v2/tickers` documenta `search`, `type` e `subType`. Para FIIs, usar `type=fund` e `subType=fii` para excluir ETFs e outros fundos. A busca pública por `MXRF11` retornou HTTP 200 com `assetType=fund` e `subType=fii`. O objeto também pode trazer um resumo de preço, que a calculadora deve ignorar no fluxo de busca para preservar a consulta manual. |
| Cotação | `GET /api/v2/stocks/quote` documenta `symbols`, `requestedSymbol`, `symbol`, `data.regularMarketPrice`, `data.currency` e `data.regularMarketTime`. A chamada pública para `PETR4` retornou HTTP 200 com BRL e horário. A mesma rota para `MXRF11` retornou HTTP 401, com mensagem de token ausente. |
| Plano gratuito | A página de preços informa 1.000 requisições por mês, uma requisição simultânea, um ativo por requisição e atualização dos dados a cada 30 minutos. A documentação de FIIs informa que a cotação simples está disponível em todos os planos. Isso ainda precisa ser validado com credencial e rota escolhida. A frequência anunciada não garante a idade máxima de cada cotação. |
| Em aberto | Validar com token do plano escolhido uma ação e um FII pela rota planejada, confirmar o comportamento de erro por ativo e verificar os termos para exibir os dados e permitir que apareçam no PNG. |

Fontes consultadas em 10/12/2026. [Tickers](https://brapi.dev/docs/tickers) · [Cotação](https://brapi.dev/docs/acoes/cotacao) · [FIIs](https://brapi.dev/docs/fiis) · [Autenticação](https://brapi.dev/docs/authentication) · [Planos](https://brapi.dev/pricing)

## Alternativas e recomendação

| Alternativa | Benefício | Custo e implicações |
| --- | --- | --- |
| Frontend Vite + TypeScript e intermediação HTTP de mesma origem | Mantém a interface pequena, separa cálculo e UI da integração, permite publicar frontend e função separadamente. | Requer definir a hospedagem dos dois componentes e configurar roteamento e ambiente local. |
| Aplicação integrada com Next.js + TypeScript | Interface e rotas de servidor compartilham a configuração. O segredo fica no servidor e a publicação pode usar uma única aplicação. | Mais estrutura de framework para uma tela, com dependência de um runtime de servidor ou função. |

**Recomendação proposta.** Usar Next.js com TypeScript, com a calculadora executada no navegador e um adaptador no servidor para a brapi. A vantagem nesta primeira versão é manter busca, cotação e segredo sob a mesma origem em um único projeto. A escolha pode ser revista se a hospedagem planejada exigir frontend estático. O cálculo e o formato de persistência podem permanecer iguais nas duas abordagens.

## Componentes e fluxo propostos

Os componentes abaixo são fronteiras da implementação proposta. Caminhos de código e contratos internos ainda serão definidos com a aprovação da stack.

| Componente | Responsabilidade |
| --- | --- |
| Tela da calculadora | Card responsivo com aporte, resumo no topo, seletor, busca, lista e ações. Cancelar ou descartar resultados de busca antigos quando o texto ou o tipo mudar. |
| Cálculo local | Modelar reais em centavos inteiros, normalizar a cotação na fronteira de entrada segundo a precisão exibida e somar com aritmética inteira. Validar faixa e capacidade de representação. Derivar totais, saldo e avisos no navegador. |
| Adaptador de dados | Receber somente critérios de busca ou símbolos e devolver dados de mercado normalizados. Validar parâmetros, usar upstream fixo, impor timeout, limitar concorrência de acordo com o plano e aplicar proteção contra consumo abusivo da cota. Manter o token no servidor e omitir credencial e detalhes internos nas respostas e logs. |
| Persistência | Guardar aporte, ativos, quantidades e últimos preços e horários em armazenamento local com versão de formato. Validar o conteúdo restaurado e lidar com armazenamento inválido ou indisponível sem impedir a simulação. |
| Exportação | Gerar no navegador uma imagem a partir do estado já calculado, com layout próprio para incluir todas as linhas. Produzir PNG sem solicitar cotações nem transmitir a simulação ao servidor. Verificar tratamento de erro quando o navegador não conseguir gerar ou salvar o arquivo. |

**Busca.** A tela envia tipo e termo ao adaptador, que consulta o catálogo e retorna símbolos e nomes. O estado local impede duplicatas. A classificação da busca deve preservar a distinção entre ações e FIIs mesmo quando o provedor devolver outros subtipos.

**Cotação.** O botão envia os símbolos selecionados. Com o plano gratuito, o adaptador consulta um ativo por chamada e coordena o limite de uma chamada simultânea, inclusive quando mais de uma pessoa usa o app. Uma atualização parcial aplica os preços recebidos e preserva preços anteriores dos ativos com falha. Um ativo removido durante a consulta não volta com a resposta. O horário exibido vem da cotação e permanece ausente quando o provedor não o enviar.

**Privacidade.** Aporte, quantidades, resultados e PNG ficam no navegador. O servidor recebe os critérios de busca e os símbolos necessários para obter dados de mercado. A integração usa a credencial da aplicação e dispensa identidade da pessoa.

## Regras e critérios verificáveis

| Critério | Evidência esperada |
| --- | --- |
| CA-01 | Buscar por ticker e nome, alternar entre ações e FIIs rapidamente e confirmar que uma resposta antiga não substitui o filtro atual. Adicionar ambos os tipos, tentar duplicar e remover um item. |
| CA-02 | Digitar 0, 100, fração, valor negativo e 101. Verificar quantidade inicial zero, controles nos limites e permanência da linha zerada. |
| CA-03 | Verificar horário presente e ausente, aviso de atraso e novas cotações somente após acionar a consulta. Editar aporte, quantidade e lista e conferir que não há chamada de cotação. |
| CA-04 e CA-05 | Reproduzir os valores do planejamento. Testar também saldo negativo com preços parciais, ativo sem preço com quantidade zero e, se aprovada, a regra de aporte vazio, zero ou inválido. |
| CA-06 | Simular timeout, indisponibilidade e falha em um único símbolo. Confirmar preservação dos preços anteriores, aviso, nova tentativa e que uma resposta atrasada não recria um ativo removido. |
| CA-07 | Recarregar, reabrir e limpar a simulação. Testar armazenamento indisponível e conteúdo inválido sem perder a possibilidade de editar a sessão atual. |
| CA-08 | Percorrer o fluxo em celular e computador, com teclado e toque. Conferir legibilidade da linha compacta, dicas, visibilidade do resumo e ausência de rolagem horizontal. |
| CA-09 | Baixar PNG com lista maior que a área visível. Abrir o arquivo e conferir linhas, valores e avisos. Verificar que o ato de exportar não dispara chamadas de cotação. |

## Testes e verificações

- **Unidade.** Cálculo em centavos, limites, validação, estado parcial e negativo, persistência versionada.
- **Integração.** Respostas controladas do provedor para busca, cotação, erros, concorrência do plano e dados incompletos. Verificar que a credencial não aparece no frontend nem nas respostas.
- **Navegador.** Percorrer a experiência em viewport móvel e desktop, conferir recuperação da simulação e abrir o PNG gerado. Incluir verificação em navegador móvel para confirmar o comportamento de salvar.
- **Provedor real.** Usar credencial de teste para uma ação e um FII com o plano selecionado. Manter essa verificação separada da suíte determinística.
- **Executado na investigação.** `git status --porcelain`, `git diff --stat origin/main...HEAD`, `git ls-tree -r --name-only HEAD`, `node --version`, `npm --version` e três consultas HTTPS públicas cujos resultados estão acima. Ainda não há comandos de teste, build ou lint declarados no repositório.

## Riscos, publicação e sequência

- A busca conforme a digitação e as atualizações por ativo podem esgotar a cota. Avaliar espera breve na digitação, reaproveitamento de resultados de busca e limite compartilhado no servidor. Editar a simulação e exportar devem continuar funcionando durante indisponibilidade.
- Se o servidor executar em várias instâncias, um limite de concorrência apenas em memória não protege a cota global. A solução depende da hospedagem e do volume previsto.
- O PNG pode exceder limites de memória ou dimensão do navegador em listas grandes. Verificar legibilidade e comportamento de erro com listas longas antes do aceite.
- Esta primeira publicação não tem migração de banco. Uma versão futura que mude o formato local deve considerar os dados já salvos. Uma reversão de publicação deve preservar a leitura das versões de dados gravadas durante a versão revertida.

| Ordem | Etapa | Dependência |
| --- | --- | --- |
| 1 | Estruturar o app, cálculo, validação e tela com dados de teste. | Aprovação da tarefa, do plano, da abordagem e da regra de aporte. |
| 2 | Implementar busca e cotação manual com tratamento de falhas. | Contrato confirmado com o plano e autenticação para o aceite do provedor real. |
| 3 | Adicionar recuperação local, reinício e PNG. | Estado da simulação e regras de exibição estabilizados. |
| 4 | Executar verificações por camada e documentar evidências. | Fluxo integrado e credencial de teste para a verificação real. |

**Handoff.** A stack e a [regra de aporte](../tasks/CALC-01.md#decisões-aprovadas) foram aprovadas. Confirmar plano, token de teste e termos antes de dar a integração real por aceita. Usar CA-01 a CA-09 para implementação e revisão.
