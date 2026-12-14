import { rota } from '@/server/api';
import { invalidarPlanilha } from '@/server/planilha';

/** POST /api/atualizar → descarta o cache do servidor para a próxima leitura vir fresca da planilha. */
export default rota({
  POST: async () => {
    invalidarPlanilha();
  },
});
