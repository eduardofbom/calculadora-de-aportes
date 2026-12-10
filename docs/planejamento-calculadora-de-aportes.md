# Calculadora de Aportes

Planejamento SEW v1.0 aprovado em 10/12/2026. Este documento reúne o escopo inicial, as decisões da sessão de UX/UI e o requisito de exportação em PNG.

## Contexto e objetivo

A calculadora ajuda quem está começando a investir e quem já faz aportes regularmente a distribuir um orçamento entre ações e fundos imobiliários (FIIs). A pessoa escolhe ativos e quantidades e acompanha quanto alocou e quanto resta em uma única tela, sem conta.

## Escopo e prioridades

1. Permitir informar o aporte em reais, buscar ações e FIIs, adicionar e remover ativos, consultar cotações sob demanda e editar quantidades.
2. Atualizar os totais a cada edição. Tratar cotações ausentes ou desatualizadas e permitir nova tentativa.
3. Restaurar a simulação no mesmo navegador e dispositivo, oferecer uma ação para limpar os dados locais e permitir exportar a simulação atual como PNG.

Os três itens fazem parte da primeira versão. A documentação do projeto fica em `docs/`, na raiz do repositório.

## Fora do escopo

- Cadastro, login e sincronização entre dispositivos.
- Compra e venda de ativos, integração com corretoras e gestão de carteira.
- Histórico de aportes, metas, relatórios e recomendações de investimento.
- Distribuição automática do saldo e atualização contínua das cotações.

## Requisitos funcionais e regras de negócio

- O seletor **Ações/FIIs** filtra as sugestões por tipo. A busca aceita correspondência parcial pelo ticker e pelo nome, quando disponível. A mesma simulação pode incluir ações e FIIs, com uma única linha por ativo.
- O ativo entra com quantidade zero. A quantidade aceita inteiros de 0 a 100 e muda por digitação ou em passos de uma unidade pelos controles de mais e menos. Quantidade zero mantém o ativo na lista e contribui com R$ 0,00.
- O botão de consulta busca ou atualiza preços sob demanda. Exibir a cotação ao lado do ativo, o horário quando disponível e uma nota discreta sobre o possível atraso de aproximadamente 30 minutos, sujeito às condições do provedor.
- O total por ativo é a cotação multiplicada pela quantidade. O total alocado soma essas posições e o saldo é o aporte menos o total alocado. Exibir valores em reais com duas casas decimais e atualizar os cálculos a cada edição, usando as cotações disponíveis.
- O aporte aceita zero e valores positivos com até duas casas decimais. Com o campo vazio ou inválido, manter o total alocado visível e o saldo indisponível. Informar como corrigir uma entrada inválida.
- Se houver um ativo com quantidade positiva e sem cotação, mostrar o total alocado e o saldo **parciais**. Informar que os valores consideram apenas os ativos com cotação.
- Se o saldo ficar negativo, exibir o valor em vermelho e a mensagem **Você ultrapassou o aporte**. Manter a edição disponível, sem modal. Se o saldo também for parcial, manter as duas indicações.
- Se a cotação falhar, preservar aporte, ativos, quantidades e últimos preços conhecidos. Indicar possível desatualização e permitir nova tentativa.
- Salvar aporte, ativos, quantidades e últimos preços e horários conhecidos no navegador. Restaurar esses dados após recarga ou reabertura no mesmo navegador e dispositivo. A ação de reiniciar também apaga os dados salvos.
- Disponibilizar a ação **Exportar PNG** para baixar uma imagem da simulação atual no celular e no computador.

## UX/UI e identidade visual

- **Hierarquia.** Um card responsivo, com prioridade para celular. A lista de ativos ocupa a maior parte do espaço. O resumo compacto fica no topo do card, próximo ao campo de aporte, e acompanha a rolagem da página.
- **Busca e lista.** O seletor de tipo fica à esquerda do campo de busca. No celular, cada ativo ocupa uma linha compacta com ticker, cotação, quantidade e total. Os controles devem permitir ajuste por toque e digitação.
- **Orientação.** A lista vazia explica brevemente como começar. Durante o uso, dicas sob demanda ajudam a entender termos como FII e total alocado.
- **Identidade.** Visual simples e acolhedor, com cantos suaves, fundo creme e verde-sálvia nas ações e seleções. O cabeçalho apresenta apenas o nome **Calculadora de Aportes**, em tipografia arredondada. Usar texto com contraste legível e manter as mensagens de estado visíveis.
- **Exportação.** A proposta é que o PNG mostre o aporte, a lista completa com cotações, quantidades e totais por ativo, o total alocado, o saldo e os avisos que afetam a leitura dos valores. Isso inclui itens abaixo da área visível no momento da exportação.

## Riscos e dependências

- A brapi é a candidata a fornecer cotações e dados para busca. Confirmar cobertura para ações e FIIs, horários disponíveis, atraso, limites e termos do plano antes de implementar.
- Se o provedor exigir chave privada, ela deve ficar fora do código entregue ao navegador.
- O uso de uma linha por ativo em telas estreitas exige conferir a legibilidade de cotações, quantidades e totais, além da facilidade de toque nos controles.
- A persistência depende do armazenamento do navegador e é perdida quando a pessoa apaga esses dados. Validar que a exportação permanece legível em listas longas.

## Critérios de aceite

| ID | Verificação |
| --- | --- |
| CA-01 | A busca sugere ativos compatíveis com o texto e o tipo escolhido. É possível adicionar uma ação e um FII na mesma lista, sem duplicatas, e remover cada um. |
| CA-02 | Cada ativo entra com quantidade zero. Digitação e controles aceitam quantidades inteiras de 0 a 100. A quantidade zero preserva a linha e seu total é R$ 0,00. |
| CA-03 | O botão consulta preços e exibe o horário quando disponível. A nota de atraso é visível. Alterar quantidades, editar o aporte ou remover um ativo atualiza os totais sem nova consulta de cotação. |
| CA-04 | Com aporte de R$ 500,00, duas unidades a R$ 100,00 e três a R$ 50,00, o total é R$ 350,00 e o saldo é R$ 150,00. Ao aumentar a primeira quantidade para quatro, o saldo passa a −R$ 50,00 em vermelho, com a mensagem de excesso e edição disponível. |
| CA-05 | Com uma posição de quantidade positiva sem cotação, o total alocado e o saldo são marcados como parciais e consideram apenas posições com preço disponível. |
| CA-06 | Se uma atualização falhar, os dados preenchidos e últimos preços persistem, há indicação de possível desatualização e é possível tentar novamente. |
| CA-07 | Após recarga ou reabertura no mesmo navegador, os dados são restaurados. Após reiniciar a calculadora e recarregar, a simulação anterior não reaparece. |
| CA-08 | No celular e no computador, o fluxo cabe em um card com resumo próximo ao aporte. A lista vazia orienta o primeiro uso e há dicas sob demanda. No celular, cada ativo aparece em uma linha compacta com controles utilizáveis. |
| CA-09 | Ao acionar **Exportar PNG** no celular ou no computador, a pessoa obtém um arquivo PNG legível que representa os valores atuais, incluindo a lista completa e, quando aplicáveis, os avisos de saldo parcial ou negativo. |

## Questões em aberto

- Validar a cotação autenticada e as condições de uso do provedor conforme a [investigação CALC-01](sprints/01/investigations/CALC-01.md).
