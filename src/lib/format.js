// Formatação e datas — funções puras, usadas no servidor e no navegador.

export const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brlCompactFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1,
});
const pctFmt = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

/** 1234.5 → "R$ 1.234,50" (troca o espaço especial por espaço comum) */
export function brl(valor, { sinal = false, compacto = false } = {}) {
  const n = Number(valor) || 0;
  const txt = (compacto && Math.abs(n) >= 10000 ? brlCompactFmt : brlFmt).format(n).replace(/ /g, ' ');
  if (sinal && n > 0) return `+${txt}`;
  return txt;
}

/** 0.1234 → "12,3%" */
export function pct(fracao) {
  return pctFmt.format(Number(fracao) || 0);
}

/** Converte "R$ 1.234,56", "1234,56", "1234.56" ou número em número. */
export function parseValor(entrada) {
  if (typeof entrada === 'number') return Number.isFinite(entrada) ? entrada : 0;
  if (entrada == null) return 0;
  let s = String(entrada).replace(/R\$/g, '').replace(/\s/g, '').trim();
  if (!s) return 0;
  // Se tem vírgula, ela é o separador decimal (pt-BR); pontos são milhar.
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  // Sem vírgula, pontos em grupos de 3 são separador de milhar: 15.858 → 15858
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

// ─── Datas ISO (YYYY-MM-DD), sempre sem fuso ──────────────────────────────────

const pad = (n) => String(n).padStart(2, '0');

export function isoDe(ano, mes, dia) {
  return `${ano}-${pad(mes)}-${pad(dia)}`;
}

/** Data de hoje no fuso de São Paulo, em ISO. */
export function hojeISO(agora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(agora);
  return partes; // en-CA já formata como YYYY-MM-DD
}

/** Número de série do Google Sheets (dias desde 30/12/1899) → ISO */
export function serialParaISO(serial) {
  if (typeof serial !== 'number' || !Number.isFinite(serial)) return null;
  const ms = Math.round(serial) * 86400000 + Date.UTC(1899, 11, 30);
  const d = new Date(ms);
  return isoDe(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** "25/12/2026" → "2026-12-25" */
export function brParaISO(txt) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(txt || '').trim());
  if (!m) return null;
  return isoDe(+m[3], +m[2], +m[1]);
}

/** "2026-12-25" → "25/12/2026" */
export function isoParaBR(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

export function partesISO(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return { ano: a, mes: m, dia: d };
}

export function somarDias(iso, dias) {
  const { ano, mes, dia } = partesISO(iso);
  const d = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return isoDe(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function diasEntre(isoA, isoB) {
  const a = partesISO(isoA);
  const b = partesISO(isoB);
  return Math.round((Date.UTC(b.ano, b.mes - 1, b.dia) - Date.UTC(a.ano, a.mes - 1, a.dia)) / 86400000);
}

export function diasNoMes(ano, mes) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** "2026-12-25" → "25 dez" (ou "25 dez 2025" se outro ano) */
export function dataCurta(iso, { anoRef } = {}) {
  if (!iso) return '';
  const { ano, mes, dia } = partesISO(iso);
  const base = `${dia} ${MESES_CURTOS[mes - 1]}`;
  return anoRef && ano !== anoRef ? `${base} ${ano}` : base;
}

/** "hoje", "ontem", "amanhã" ou data curta */
export function dataRelativa(iso, hoje = hojeISO()) {
  if (!iso) return '';
  const diff = diasEntre(hoje, iso);
  if (diff === 0) return 'Hoje';
  if (diff === -1) return 'Ontem';
  if (diff === 1) return 'Amanhã';
  return dataCurta(iso, { anoRef: partesISO(hoje).ano });
}

// ─── Competência (mês de referência) "YYYY-MM" ────────────────────────────────

/** Texto da planilha: "07 - JULHO" */
export function rotuloMesPlanilha(mes) {
  return `${pad(mes)} - ${MESES[mes - 1].toUpperCase()}`;
}

/** "07 - JULHO" → 7 */
export function numeroDoMesPlanilha(txt) {
  const m = /^(\d{1,2})/.exec(String(txt || '').trim());
  const n = m ? +m[1] : NaN;
  return n >= 1 && n <= 12 ? n : null;
}

/**
 * Descobre o ano da competência a partir do mês ("07 - JULHO") e da data.
 * A planilha só guarda o mês; o ano vem da data, com ajuste na virada do ano
 * (ex.: salário de janeiro pago em 30/12 → competência janeiro do ano seguinte).
 */
export function competenciaDe(mesPlanilha, dataISO, anoExplicito) {
  const mes = numeroDoMesPlanilha(mesPlanilha);
  if (!mes) return dataISO ? dataISO.slice(0, 7) : null;
  if (anoExplicito) return `${anoExplicito}-${pad(mes)}`;
  if (!dataISO) return null;
  const { ano, mes: mesData } = partesISO(dataISO);
  let a = ano;
  if (mes - mesData > 6) a -= 1;
  else if (mesData - mes > 6) a += 1;
  return `${a}-${pad(mes)}`;
}

export function competenciaAtual(hoje = hojeISO()) {
  return hoje.slice(0, 7);
}

export function somarMeses(comp, n) {
  const [a, m] = comp.split('-').map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/** "2026-07" → "Julho 2026" (ou "Julho" com curto) */
export function nomeCompetencia(comp, { curto = false, semAno = false } = {}) {
  if (!comp) return '';
  const [a, m] = comp.split('-').map(Number);
  const nome = curto ? MESES_CURTOS[m - 1] : MESES[m - 1];
  return semAno ? nome : `${nome} ${a}`;
}
