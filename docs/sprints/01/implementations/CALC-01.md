# Implementação — CALC-01

| Campo | Valor |
| --- | --- |
| Branch | `feat/calculadora-de-aportes` |
| Revisão | Aguardando revisão independente |
| Referências | [Tarefa aprovada](../tasks/CALC-01.md) · [Investigação aprovada](../investigations/CALC-01.md) · [Planejamento](../../../planejamento-calculadora-de-aportes.md) |

## Entrega

- `app/` apresenta o card responsivo, busca por tipo, edição de quantidade, resumo, avisos, controles de atualização e exportação.
- `lib/calculator.ts` calcula valores em centavos inteiros e valida o estado recuperado do armazenamento local. O saldo fica indisponível com aporte ausente ou inválido e mantém os avisos aprovados de excesso e parcialidade.
- `app/api/market/route.ts` e `lib/market.ts` validam os parâmetros e intermedeiam a brapi. A busca ignora o preço do catálogo. Cotações usam o botão de atualização, uma chamada upstream por ativo e fila serial por processo. A interface aplica respostas parciais e conserva preços anteriores em caso de falha.
- `lib/export-png.ts` desenha a lista completa, resumo e avisos num canvas local e baixa a imagem. Se a lista ultrapassar a dimensão suportada para uma imagem legível, a interface mostra um erro.
- `tests/` cobre domínio e adaptador com respostas controladas, além do fluxo de navegador em desktop e celular emulado.

## Execução local

Use Node.js 24. Instale as dependências com `npm ci` e execute `npm run dev`. Para consultar ativos que exigem autenticação, configure `BRAPI_TOKEN` em `.env.local` no servidor. O arquivo é ignorado pelo Git. A versão de produção pode ser executada com `npm run build` seguido de `npm run start`.

Os testes de navegador usam Chromium. Em uma máquina com o Chromium do Playwright instalado, rode `npm run test:e2e` após o build. Para usar um Chromium existente, informe o executável em `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Validação observada

Ambiente Codex Cloud com Node.js v24.22.3, npm 11.19.1 e Chromium 156.

| Comando ou verificação | Resultado |
| --- | --- |
| `npm test` | Código 0. Seis casos de domínio e adaptador passaram. |
| `npm run lint` | Código 0. ESLint executado sem alterações automáticas. |
| `npm run build` | Código 0. Build Next.js e checagem TypeScript concluídos. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run test:e2e` | Código 0. Quatro verificações passaram. Em ambas as dimensões de tela, foram conferidos cálculo, falhas total e parcial, restauração, reinício e arquivo PNG de uma lista de 24 posições. |
| Requisições HTTP ao build local | A página respondeu HTTP 200. Busca com tipo inválido e cotação com símbolo inválido responderam HTTP 400. Sem token, a busca encontrou MXRF11 e o endpoint de cotação retornou preço e horário para PETR4 e falha por ativo para MXRF11. |
| Inspeção visual móvel | Card, resumo negativo, linhas de ativos, controles e ações conferidos em viewport de 390 px. |

## Decisões e limites de validação

- O Next.js 16.5.1 falhou ao interpretar a saída do comando de configuração do TypeScript 6. O build passou ao usar a API do compilador TypeScript via `experimental.useTypeScriptCli: false`, com checagem de tipos ativa.
- Na instância de prévia, a fila e o limite de solicitações operam em memória. Uma implantação com múltiplas réplicas precisará coordenar esses limites entre processos conforme a cota contratada.
- O aceite de CA-03 e CA-06 com dados reais de FIIs continua pendente de token de teste e plano confirmado. Os estados funcionais de CA-01 a CA-09 foram verificados com dados controlados. A exportação foi testada em Chromium desktop e móvel emulado. Falta conferir o comportamento de download em um celular físico e confirmar os termos do provedor para uso no PNG.

## Revisão

Comparar o diff aos critérios CA-01 a CA-09 e reproduzir o build e os testes acima. Antes de aceitar a integração em produção, validar uma ação e um FII com token e revisar os termos de uso do plano.
