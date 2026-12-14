import { rota } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { resumoDividas } from '@/lib/finance';

export default rota({
  GET: async () => resumoDividas(await carregarPlanilha()),
});
