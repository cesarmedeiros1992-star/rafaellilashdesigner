/**
 * Formatação e validação no padrão brasileiro.
 * Datas: sempre exibidas no fuso America/Sao_Paulo.
 */
export const TZ = "America/Sao_Paulo";

const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
/** 12345 (centavos) → "R$ 123,45" */
export function brl(cents: number | null | undefined): string {
  return brlFmt.format((cents ?? 0) / 100).replace(/\u00a0/g, " ");
}

/** "123,45" | "123.45" | "R$ 1.234,50" → centavos */
export function parseBrl(input: string): number {
  const clean = input.replace(/[^\d,.-]/g, "");
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

const dateFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const weekdayFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long" });
const shortWeekdayFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short" });
const dayMonthFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "short" });

export const fmtDate = (d: string | Date) => dateFmt.format(new Date(d));
export const fmtTime = (d: string | Date) => timeFmt.format(new Date(d));
export const fmtDateTime = (d: string | Date) => `${fmtDate(d)} às ${fmtTime(d)}`;
export const fmtWeekday = (d: string | Date) => weekdayFmt.format(new Date(d));
export const fmtShortWeekday = (d: string | Date) => shortWeekdayFmt.format(new Date(d)).replace(".", "");
export const fmtDayMonth = (d: string | Date) => dayMonthFmt.format(new Date(d)).replace(".", "");

/** Data ISO "2026-12-07" → "07/12/2026" (sem conversão de fuso) */
export function fmtIsoDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** Data local (fuso do studio) no formato YYYY-MM-DD */
export function localIsoDate(d: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Soma dias a uma data ISO (YYYY-MM-DD), sem depender de fuso */
export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Dia da semana (0 = domingo) de uma data ISO */
export function weekdayOfIso(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Converte data local + hora local ("14:30") do studio em ISO UTC (Brasil sem horário de verão: UTC−3) */
export function localToUtcIso(dateIso: string, time: string): string {
  return new Date(`${dateIso}T${time.length === 5 ? time + ":00" : time}-03:00`).toISOString();
}

// ---------- Telefone / WhatsApp -------------------------------------------
/** Só dígitos, sem o 55 do país */
export function phoneDigits(input: string): string {
  let d = (input ?? "").replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d.slice(0, 11);
}

/** Máscara de digitação: (41) 99146-7139 */
export function maskPhone(input: string): string {
  const d = phoneDigits(input);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Celular brasileiro válido: DDD válido + 9 + 8 dígitos */
export function isValidMobile(input: string): boolean {
  return /^[1-9][1-9]9\d{8}$/.test(phoneDigits(input));
}

/** "(41) 99146-7139" → "+5541991467139" */
export function toE164(input: string): string {
  return `+55${phoneDigits(input)}`;
}

/** "+5541991467139" → "(41) 99146-7139" */
export function fmtPhone(e164: string | null | undefined): string {
  return e164 ? maskPhone(e164) : "";
}

// ---------- CPF ---------------------------------------------------------------
export function maskCpf(input: string): string {
  const d = input.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

/** Validação dos dígitos verificadores do CPF */
export function isValidCpf(input: string): boolean {
  const d = input.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

// ---------- Datas de aniversário -------------------------------------------
/** Máscara dd/mm/aaaa */
export function maskDate(input: string): string {
  const d = input.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** "25/07/1998" → "1998-07-25" (ou null se inválida) */
export function parseBrDate(input: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input.trim());
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const dt = new Date(Date.UTC(+yyyy, +mm - 1, +dd));
  if (dt.getUTCFullYear() !== +yyyy || dt.getUTCMonth() !== +mm - 1 || dt.getUTCDate() !== +dd) return null;
  return `${yyyy}-${mm}-${dd}`;
}

export function firstName(full: string | null | undefined): string {
  return (full ?? "").trim().split(/\s+/)[0] ?? "";
}

export function minutesLabel(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}
