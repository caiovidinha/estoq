import { rota, erro } from '@/server/api';
import { carregarPlanilha, invalidarPlanilha } from '@/server/planilha';
import { escrever } from '@/server/google';
import { ICONES_CATEGORIA } from '@/lib/icones';

/** POST /api/categorias { nome, icone } → adiciona em Configurações (colunas A e F) */
export default rota({
  POST: async (req) => {
    const nome = String(req.body?.nome || '').trim();
    const icone = String(req.body?.icone || '').trim();
    if (!nome) throw erro('Dê um nome à categoria');
    if (nome.length > 40) throw erro('Nome muito longo');
    if (icone && !ICONES_CATEGORIA.includes(icone)) throw erro('Ícone inválido');
    const s = await carregarPlanilha({ fresco: true });
    if (s.config.categorias.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) {
      throw erro('Essa categoria já existe');
    }
    const linha = s.config.categorias.length + 2;
    await escrever(`'Configurações'!A${linha}`, [[nome]]);
    if (icone) await escrever(`'Configurações'!F${linha}`, [[icone]]);
    invalidarPlanilha();
    return { nome, icone };
  },
});
