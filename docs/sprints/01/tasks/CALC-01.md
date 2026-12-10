# CALC-01 — Calculadora de Aportes v1

| Campo | Valor |
| --- | --- |
| Sprint | 01, identificação proposta |
| Status | Aprovada em 10/12/2026 |
| Branch | `feat/calculadora-de-aportes` |
| Referências | [Planejamento](../../../planejamento-calculadora-de-aportes.md) · [Investigação técnica](../investigations/CALC-01.md) |

## Resultado esperado

Em uma tela responsiva, a pessoa informa um aporte em reais, seleciona ações e FIIs, consulta cotações sob demanda e ajusta quantidades. Ela acompanha o total por ativo, o total alocado e o saldo, pode retomar a simulação no navegador e pode exportá-la em PNG.

## Escopo e sequência

1. Criar a tela e o cálculo local com validação de quantidades, resumo e estados de saldo.
2. Integrar a busca por tipo e a cotação manual. Tratar respostas parciais, falhas e nova tentativa.
3. Restaurar e limpar a simulação local. Exportar a lista completa e o resumo atual em PNG.
4. Verificar os critérios no celular e no computador, incluindo uma lista longa e falhas do provedor.

Cadastro, sincronização, negociação, gestão de carteira, recomendação e atualização automática de preços ficam fora do escopo.

## Aceite

Aplicam-se os critérios **CA-01 a CA-09** do [planejamento](../../../planejamento-calculadora-de-aportes.md#critérios-de-aceite). A investigação detalha os casos negativos e as evidências esperadas.

## Decisões aprovadas

- **Aporte.** Aceitar zero e valores não negativos com até duas casas decimais. Campo vazio mantém o total alocado disponível e o saldo indisponível. Entrada inválida mostra orientação e mantém o saldo indisponível até a correção.
- **Entrega inicial.** Adotar a abordagem técnica da investigação. O fluxo local pode ser desenvolvido sem credencial. O aceite da integração real exige um token de teste e a confirmação das condições de uso do provedor.
