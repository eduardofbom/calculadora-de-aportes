# Histórico de preços na ficha

A visualização inicial cobre todo o período informado pela fonte e seleciona o pregão mais recente da série. A amostra de desenvolvimento cobre 12 meses e usa alguns pregões espaçados para demonstrar a leitura. O eixo horizontal usa a distância em dias corridos. O seletor percorre os pregões informados.

O período tem início e fim inclusivos. Os pontos usam a data do pregão na B3 (AAAA-MM-DD) e são únicos e crescentes. A referência indica a data dos dados publicados e pode ser posterior ao fim do período. Sem horário associado, o dia do calendário é exibido diretamente. Um pregão esperado cujo preço esteja ausente deve ser entregue com fechamento nulo. Dias sem pregão ficam fora da série. Um fechamento nulo interrompe o traçado, e um zero confirmado continua sendo um valor.

A interface pública da ficha oferece `priceHistory` com fonte, referência, período e pontos. O gráfico exibe a cotação de fechamento original (`closeCents`, em centavos). Esse valor também serve como denominador para o Dividend Yield. O fechamento comparável (`comparableCents`, em centavos) fica disponível para cálculos de valorização e considera apenas eventos que alteram o preço unitário. Cada valor pode estar indisponível de forma independente.
