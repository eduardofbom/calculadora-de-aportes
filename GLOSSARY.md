# Calculadora de Aportes

Calculadora para simular aportes e área pública para pesquisar ações, units e FIIs negociados na B3.

## Pesquisa de ativos

**Pregão**:
Sessão de negociação da B3 identificada pela data local da bolsa.

**Cotação de fechamento**:
Preço por ação, unit ou cota ao fim de um **pregão**.

**Fechamento comparável**:
**Cotação de fechamento** expressa na mesma base unitária dos demais pontos da comparação, com ajuste por eventos como desdobramentos e grupamentos.

**Valorização em 12 meses**:
Variação percentual do preço entre os **fechamentos comparáveis** de uma janela de 12 meses. Considera exclusivamente a mudança do preço por ação, unit ou cota.

**Valor de mercado**:
Valor total da empresa ou valor de mercado de todas as cotas do FII, expresso em reais.

**Ticker representativo**:
Ticker que identifica a empresa ou o fundo no ranking de **valor de mercado**. Para uma empresa, é o ticker de seu ativo mais líquido.

## Proventos

**Provento**

Evento de pagamento em dinheiro por ação, unit ou cota. Inclui dividendos, juros sobre capital próprio (JCP), rendimentos e amortizações.

**Data-com**

Data da posição que dá direito a receber o **provento**.

**Data de pagamento**

Data em que o **provento** foi pago.

**Cobertura de proventos**

Intervalo consultado pela **data de pagamento**, com indicação de cobertura completa ou parcial. A ausência de pagamentos só pode ser confirmada para um período com cobertura completa.

**Dividend Yield em 12 meses**

Razão entre os **proventos** elegíveis brutos pagos por unidade nos 12 meses até a data de referência e a última **cotação de fechamento** válida até essa data. Considera dividendos e JCP para ações e units e rendimentos para FIIs. Amortizações não entram na soma.

**Fechamento mensal**

Último **pregão** do mês na B3. A data desse pregão independe da disponibilidade da **cotação de fechamento** do ativo.

**Fechamento anual**

Último **pregão** do ano na B3, mesmo quando falta a **cotação de fechamento** do ativo.

**Dividend Yield anual no histórico**

Soma dos **proventos** elegíveis pagos nos cinco anos até o **fechamento anual**, por ação, unit ou cota. Em percentual, divide-se essa soma pela **cotação de fechamento** daquele pregão e multiplica-se por 100.
