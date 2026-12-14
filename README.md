# Cashflow

Controle financeiro pessoal em cima da planilha **Controle Financeiro** do Google Sheets.
A planilha continua sendo a fonte de verdade: o app lê e grava nas mesmas abas e colunas de sempre.

## O que tem

| Tela | Para quê |
|---|---|
| **Início** | Saldo da conta, VR e limite livre dos cartões; quanto dá para gastar por dia; próximas contas; últimos lançamentos; alerta de contas atrasadas e de dias sem lançar. |
| **Lançamentos** | Tudo de conta, crédito e VR, por mês, origem, situação e categoria, com busca em todos os meses. |
| **A pagar e receber** | Atrasados, próximos 7 dias e meses seguintes, com ✓ para marcar pago/recebido. |
| **Cartões** | Limite livre de cada cartão (considerando todas as parcelas em aberto), faturas mês a mês e as compras de cada fatura. |
| **Planejamento** | Saldo dia a dia do mês, horizonte de 9 meses, orçamento do dia a dia (aba Diário) e simulação de gasto diário. |
| **Relatórios** | Gastos e receitas por categoria em qualquer período, comparação com o período anterior, maiores gastos e visão anual. |
| **Assinaturas** | Lança as assinaturas do mês no crédito de uma vez, sem duplicar as que já estão lá. |
| **Dívidas** | Parcelamentos e empréstimos da aba Pagamentos: quanto falta, parcela e valor de quitação. |
| **Investimentos** | Carteira com cotações, rebalanceamento com divisão do próximo aporte, simulador de independência financeira, valuation e assistente. |
| **Ajustes** | Categorias (com ícone), contas, cartões e sair. |

Um único formulário lança qualquer coisa: despesa ou receita, na conta, no crédito (com parcelamento) ou no VR.
Atalho no computador: tecla **N**.

## Rodando localmente

```bash
npm install
cp .env.example .env.local   # preencha as variáveis
npm run dev                  # http://localhost:3000
```

Com `SHEETS_DRY_RUN=1` nada é gravado na planilha: o terminal mostra a linha que seria escrita.

```bash
npm test      # testes dos cálculos e da montagem das linhas
npm run lint
npm run build
```

## Publicando na Vercel

1. Configure as variáveis de `.env.example` no projeto da Vercel (no mínimo `APP_PASSWORD` e as três do Google).
2. Sem `APP_PASSWORD` o app responde 503 em produção, de propósito: todas as páginas e rotas `/api` exigem login.

## Como funciona

```
src/
  lib/         funções puras (formatação, datas, competência, cálculos financeiros)
  server/      só servidor: Google Sheets, leitura da planilha, escrita, sessão
  middleware.js  exige login em tudo
  pages/api/   rotas finas que chamam lib/ e server/
  pages/       telas
  components/  interface (ui/, layout/, lancamentos/, investimentos/)
tests/         node --test
```

- **Leitura:** `server/planilha.js` busca todas as abas usadas numa única chamada (`batchGet`), normaliza
  cada linha (data ISO, valor numérico, mês de referência com ano corrigido) e guarda em cache por 15 s.
- **Escrita:** `server/lancamentos.js` monta a linha no formato exato da planilha. Antes de editar,
  mudar situação ou excluir, confere se a linha ainda é a mesma (as linhas mudam de posição quando
  alguém exclui algo na planilha) e recusa com 409 se mudou.
- **Cálculos:** `lib/finance.js` (cartões, fluxo diário, horizonte, totais, relatórios, assinaturas).
  Os totais mensais começam em `INICIO_FLUXO` (`lib/config.js`, 15/06/2026), quando a coluna FIXA passou a ser usada.

### Convenções da planilha que o app segue

- Extratos: `TIPO | CATEGORIA | VALOR | DATA | MÊS | DETALHES | SITUAÇÃO | CONTA/CARTÃO | FIXA` (+ `ANO` no crédito).
- Despesas são negativas; receitas, positivas. Situação: `Pago`/`A pagar`, `Recebido`/`A receber`.
- Pagamento de fatura na conta: categoria `Cartão`, detalhes `Fatura <cartão>` (o valor é fórmula; o app não o sobrescreve).
- Aporte em investimento: categoria `Investimentos`.
