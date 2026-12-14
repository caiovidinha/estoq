import { rota } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';

/** Listas usadas nos formulários: categorias (com ícone), contas e cartões. */
export default rota({
  GET: async () => {
    const s = await carregarPlanilha();
    // Categorias mais usadas primeiro, para o formulário rápido
    const uso = {};
    s.lancamentos.forEach((l) => { uso[l.categoria] = (uso[l.categoria] || 0) + 1; });
    return {
      ...s.config,
      categorias: s.config.categorias.map((c) => ({ ...c, uso: uso[c.nome] || 0 })),
    };
  },
});
