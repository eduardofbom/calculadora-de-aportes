# Rankings públicos

## P/VP

- Ordenação crescente pelo múltiplo original. Em caso de empate, prevalece a ordem alfabética do ticker.
- Exibição em português do Brasil com duas casas decimais e sufixo `×`. O arredondamento de exibição ocorre após a classificação.
- Ações e units disputam as mesmas cinco posições. FIIs têm sua própria lista. O ranking exige um P/VP finito e estritamente positivo.
- A cobertura fica parcial quando a fonte aponta universo incompleto, há valores excluídos ou restam menos de cinco ativos elegíveis. A ficha preserva valores finitos confirmados pela fonte, como zero, e apresenta fonte e data do indicador.
- A referência usa uma data de calendário (`AAAA-MM-DD`). As amostras de desenvolvimento usam o mesmo P/VP na ficha e no ranking.

## Valorização em 12 meses

- A valorização é o fechamento final comparável dividido pelo fechamento inicial comparável menos um. Os fechamentos usam a mesma base unitária após desdobramentos e grupamentos. Proventos ficam fora do cálculo.
- O ranking usa a data de referência da publicação como fim da janela. A ficha usa o fim do período coberto pela série de preços. O início é a mesma data de calendário 12 meses antes, com 29 de fevereiro ajustado para 28 de fevereiro.
- A cobertura declarada deve incluir ambas as datas da janela. Por padrão, os fechamentos devem coincidir com essas datas. Quando uma delas não é pregão, a fonte precisa informar em `comparisonSessions` a referência da janela (`asOf`) e os dois pregões esperados (`initial`, `final`), conforme o calendário da bolsa. Cada um deve corresponder ao último ponto até a respectiva data, inclusive. A ausência de pontos por si só não comprova dias sem pregão. Lacuna ou fechamento comparável sem valor positivo em qualquer pregão selecionado torna o indicador indisponível.
- A classificação usa a variação sem arredondamento, da maior para a menor, incluindo zero confirmado e variações negativas. O percentual exibido tem duas casas decimais. As regras de desempate, Top 5 e cobertura parcial seguem as demais listas.
- Cada lista indica a referência da publicação e a fonte. A ficha informa os dois pregões da comparação e a fonte dos fechamentos.

## Valor de mercado

- Ações e units são agrupadas pelo identificador verificado da empresa. FIIs são agrupados pelo identificador verificado do fundo. Os identificadores da amostra são atribuídos explicitamente a entidades fictícias.
- O ranking de ações e units usa o valor total da empresa. O ticker representativo é o de maior volume financeiro médio diário em reais nos 20 pregões encerrados na data de referência. Em caso de empate, prevalece a ordem alfabética do ticker. Quando há mais de um ticker e a fonte deixa algum volume indisponível, a empresa fica fora da lista e a cobertura fica parcial.
- O ranking de FIIs usa o valor de mercado de todas as cotas. Se a fonte informar múltiplos tickers elegíveis para o mesmo fundo, prevalece a ordem alfabética do ticker.
- As duas listas ordenam os valores positivos do maior para o menor, com desempate alfabético pelo ticker representativo. O valor deve corresponder à fonte e à data de referência da lista. Na ficha, o cartão mostra valor em reais, fonte e data, e aceita zero confirmado.
- O total pode vir de qualquer ticker da entidade, independentemente da liquidez. Totais válidos divergentes na mesma referência excluem a entidade e tornam a cobertura parcial. O total consolidado deve coincidir com o da ficha na mesma referência. A amostra compartilha esse valor entre todos os tickers da entidade.

## Dividend Yield

Cada lista identifica as fontes dos proventos e dos fechamentos dos itens exibidos, sem repetir fontes compartilhadas. Quando a lista está vazia, indica a fonte da publicação.

## Consulta

A consulta pública recebe um conjunto de candidatos por indicador, com data, fonte e cobertura por categoria. A classificação limita e numera os itens após ordenar os valores elegíveis. Cada entrada aponta para a ficha pelo ticker do ativo. Os cálculos e as regras de seleção específicas do indicador alimentam os candidatos.
