import { rota, erro } from '@/server/api';
import { carregarPlanilha, invalidarPlanilha } from '@/server/planilha';
import { escrever, limpar } from '@/server/google';

// Fórmula da coluna H (média mensal paga da categoria), igual à usada na planilha
const formulaMedia = (linha) => `=-SEERRO((SOMASES(Extrato!C:C;Extrato!B:B;F${linha};Extrato!G:G;"Pago")+SOMASES('Extrato Crédito'!C:C;'Extrato Crédito'!B:B;F${linha};'Extrato Crédito'!G:G;"Pago"))/CONT.VALORES(unique({FILTER(Extrato!E:E;Extrato!B:B=F${linha};Extrato!G:G="Pago");FILTER('Extrato Crédito'!E:E;'Extrato Crédito'!B:B=F${linha};'Extrato Crédito'!G:G="Pago")}));0)`;

const valorValido = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw erro('Valor inválido');
  return Math.round(n * 100) / 100;
};

async function marcarCategoria(s, nome, marcada) {
  const cat = s.diario.categorias.find((c) => c.nome.toLowerCase() === nome.toLowerCase());
  if (cat) await escrever(`'Diário'!K${cat.linha}`, [[marcada]]);
}

/**
 * Orçamento de gastos variáveis (aba Diário).
 * GET    → previsão por categoria, alvo diário e categorias disponíveis
 * POST   { categoria, previsto } → inclui categoria no orçamento
 * PUT    { linha, previsto }     → muda o valor previsto
 * DELETE { linha, categoria }    → remove do orçamento
 */
export default rota({
  GET: async () => {
    const s = await carregarPlanilha();
    const usadas = new Set(s.diario.previsao.map((p) => p.categoria.toLowerCase()));
    return {
      alvo: s.diario.alvo,
      previsao: s.diario.previsao,
      totalPrevisto: s.diario.previsao.reduce((t, p) => t + p.previsto, 0),
      disponiveis: s.config.categorias.map((c) => c.nome).filter((n) => !usadas.has(n.toLowerCase())),
    };
  },
  POST: async (req) => {
    const categoria = String(req.body?.categoria || '').trim();
    if (!categoria) throw erro('Escolha a categoria');
    const previsto = valorValido(req.body?.previsto);
    const s = await carregarPlanilha({ fresco: true });
    if (s.diario.previsao.some((p) => p.categoria.toLowerCase() === categoria.toLowerCase())) {
      throw erro('Essa categoria já está no orçamento');
    }
    const ocupadas = new Set(s.diario.previsao.map((p) => p.linha));
    let linha = 2;
    while (ocupadas.has(linha)) linha += 1;
    await escrever(`'Diário'!F${linha}:H${linha}`, [[categoria, previsto, formulaMedia(linha)]]);
    await marcarCategoria(s, categoria, true);
    invalidarPlanilha();
  },
  PUT: async (req) => {
    const linha = parseInt(req.body?.linha, 10);
    const s = await carregarPlanilha({ fresco: true });
    if (!s.diario.previsao.some((p) => p.linha === linha)) throw erro('Linha não encontrada', 409);
    await escrever(`'Diário'!G${linha}`, [[valorValido(req.body?.previsto)]]);
    invalidarPlanilha();
  },
  DELETE: async (req) => {
    const linha = parseInt(req.body?.linha, 10);
    const s = await carregarPlanilha({ fresco: true });
    const item = s.diario.previsao.find((p) => p.linha === linha);
    if (!item) throw erro('Linha não encontrada', 409);
    await limpar(`'Diário'!F${linha}:H${linha}`);
    await marcarCategoria(s, item.categoria, false);
    invalidarPlanilha();
  },
});
