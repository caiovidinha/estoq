// Cliente do Google Sheets (somente servidor).
import { google } from 'googleapis';

let cliente = null;

/** Aceita o ID puro ou o link inteiro da planilha (com ou sem espaços/aspas). */
export function extrairIdPlanilha(valor) {
  const v = String(valor || '').trim().replace(/^['"]|['"]$/g, '');
  const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(v);
  return m ? m[1] : v;
}

export function spreadsheetId() {
  const id = extrairIdPlanilha(process.env.GOOGLE_SHEETS_ID);
  if (!id) throw new Error('GOOGLE_SHEETS_ID não configurado');
  return id;
}

let cacheTitulo = null;
/** Título da planilha conectada (para conferir na tela de Ajustes). */
export async function infoPlanilha() {
  const id = spreadsheetId();
  if (cacheTitulo?.id !== id) {
    const meta = await getSheets().spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' });
    cacheTitulo = { id, titulo: meta.data.properties.title };
  }
  return { titulo: cacheTitulo.titulo, id, final: id.slice(-6) };
}

export function getSheets() {
  if (cliente) return cliente;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const chave = process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !chave) throw new Error('Credenciais do Google não configuradas');
  const auth = new google.auth.GoogleAuth({
    credentials: { client_email: email, private_key: chave.replace(/\\n/g, '\n') },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  cliente = google.sheets({ version: 'v4', auth });
  return cliente;
}

/** Modo de teste: quando SHEETS_DRY_RUN=1 nenhuma escrita é enviada à planilha. */
export function dryRun() {
  return process.env.SHEETS_DRY_RUN === '1';
}

/** Lê vários intervalos numa única chamada, com números e datas crus. */
export async function lerIntervalos(ranges) {
  const res = await getSheets().spreadsheets.values.batchGet({
    spreadsheetId: spreadsheetId(),
    ranges,
    valueRenderOption: 'UNFORMATTED_VALUE',
    dateTimeRenderOption: 'SERIAL_NUMBER',
  });
  return (res.data.valueRanges || []).map((vr) => vr.values || []);
}

/**
 * Lê um intervalo com os valores formatados (texto como aparece na planilha).
 * Mantido para as rotas de investimentos, que já tratam texto.
 */
export async function getRange(range) {
  const res = await getSheets().spreadsheets.values.get({ spreadsheetId: spreadsheetId(), range });
  return res.data.values || [];
}

let cacheIdsAbas = null;
export async function idDaAba(titulo) {
  if (!cacheIdsAbas) {
    const meta = await getSheets().spreadsheets.get({
      spreadsheetId: spreadsheetId(),
      fields: 'sheets.properties(sheetId,title)',
    });
    cacheIdsAbas = Object.fromEntries(meta.data.sheets.map((s) => [s.properties.title, s.properties.sheetId]));
  }
  if (!(titulo in cacheIdsAbas)) throw new Error(`Aba "${titulo}" não encontrada`);
  return cacheIdsAbas[titulo];
}

/** Coloca aspas no nome da aba quando necessário: Extrato Crédito → 'Extrato Crédito' */
export function aba(nome) {
  return /^[A-Za-z0-9_]+$/.test(nome) ? nome : `'${nome.replace(/'/g, "''")}'`;
}

export async function escrever(range, linhas) {
  if (dryRun()) {
    console.info('[dry-run] update', range, JSON.stringify(linhas));
    return;
  }
  await getSheets().spreadsheets.values.update({
    spreadsheetId: spreadsheetId(),
    range,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: linhas },
  });
}

export async function anexar(range, linhas) {
  if (dryRun()) {
    console.info('[dry-run] append', range, JSON.stringify(linhas));
    return;
  }
  await getSheets().spreadsheets.values.append({
    spreadsheetId: spreadsheetId(),
    range,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: linhas },
  });
}

export async function limpar(range) {
  if (dryRun()) {
    console.info('[dry-run] clear', range);
    return;
  }
  await getSheets().spreadsheets.values.clear({ spreadsheetId: spreadsheetId(), range });
}

export async function excluirLinha(tituloAba, linha) {
  if (dryRun()) {
    console.info('[dry-run] deleteRow', tituloAba, linha);
    return;
  }
  const sheetId = await idDaAba(tituloAba);
  await getSheets().spreadsheets.batchUpdate({
    spreadsheetId: spreadsheetId(),
    requestBody: {
      requests: [{
        deleteDimension: {
          range: { sheetId, dimension: 'ROWS', startIndex: linha - 1, endIndex: linha },
        },
      }],
    },
  });
}
