// Ajustes gerais do app.

/**
 * A partir desta data a planilha segue a convenção da coluna FIXA
 * (fixa = conta recorrente, não fixa = gasto do dia a dia).
 * Antes disso os dados não são confiáveis para os cálculos de fluxo e totais.
 */
export const INICIO_FLUXO = '2026-06-15';

/** Categorias com papel especial nos cálculos. */
export const CATEGORIA_CARTAO = 'cartão'; // pagamento de fatura no extrato da conta
export const CATEGORIA_INVESTIMENTO = 'investimentos';
export const CATEGORIA_TRANSFERENCIA = 'transferência'; // dinheiro entre contas/caixinhas: não é receita nem gasto

/** Quantos meses o horizonte de saldos projeta à frente. */
export const MESES_HORIZONTE = 9;
