import { rota } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { infoPlanilha } from '@/server/google';

/** Listas usadas nos formulários: categorias (com ícone), contas e cartões. */
export default rota({
  GET: async () => {
    const [s, planilha] = await Promise.all([carregarPlanilha(), infoPlanilha()]);
    // Categorias mais usadas primeiro, para o formulário rápido
    const uso = {};
    s.lancamentos.forEach((l) => { uso[l.categoria] = (uso[l.categoria] || 0) + 1; });
    return {
      ...s.config,
      planilha: { titulo: planilha.titulo, final: planilha.final },
      categorias: s.config.categorias.map((c) => ({ ...c, uso: uso[c.nome] || 0 })),
    };
  },
});
