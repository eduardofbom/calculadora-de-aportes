# Histórico de Dividend Yield

O ponto mensal usa a data do último pregão do mês encerrado na B3. A fonte informa essas datas em `monthEndSessions`, uma por mês consecutivo, em ordem crescente. A série inicia e termina nos meses indicados, com o último selecionado. Não se infere o calendário da bolsa da última cotação disponível, que pode ser de um pregão anterior ou de um mês em curso. Calendário ausente ou inconsistente deixa o histórico indisponível. A amostra é fictícia.

Para cada data D, a janela abrange os pagamentos posteriores a D menos um ano civil e inclui D. Em 29/02, o limite inferior recua para 28/02 do ano anterior. Por exemplo, em 27/02/2026 contam os pagamentos de 28/02/2025 a 27/02/2026. Não há ajuste do limite inferior para dias úteis. A data-com não interfere na soma.

A soma em reais considera dividendos e JCP brutos de ações e units ou rendimentos de FIIs. Amortizações ficam de fora. Só a cobertura completa de toda a janela permite confirmar um valor, inclusive zero. A razão usa o fechamento original positivo do pregão D em reais. A falta dessa cotação interrompe apenas a série percentual.

Os cálculos usam números de dupla precisão, sem arredondamento intermediário. A apresentação limita a soma a oito casas decimais e exibe a razão multiplicada por 100 com duas casas decimais. As datas seguem o calendário local da B3.
