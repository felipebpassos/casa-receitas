// Datas são trabalhadas como strings locais "YYYY-MM-DD" (coluna `date` do Postgres),
// evitando problemas de fuso horário com Date/UTC.

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Segunda-feira da semana da data informada. */
export function weekStartOf(iso: string): string {
  const d = parseISODate(iso);
  const diff = (d.getDay() + 6) % 7; // segunda = 0
  d.setDate(d.getDate() - diff);
  return toISODate(d);
}

export function today(): string {
  return toISODate(new Date());
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function formatShort(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

/** Data e hora (ISO, ex.: `created_at`) como "dd/mm/aaaa", no fuso do aparelho. */
export function formatDate(timestamp: string): string {
  const [y, m, d] = toISODate(new Date(timestamp)).split('-');
  return `${d}/${m}/${y}`;
}

export function weekdayName(iso: string): string {
  return WEEKDAYS[parseISODate(iso).getDay()];
}

export function weekLabel(weekStart: string): string {
  return rangeLabel(weekStart, addDays(weekStart, 6));
}

/** "15/12 a 21/12"; um dia só: "15/12". */
export function rangeLabel(start: string, end: string): string {
  return start === end ? formatShort(start) : `${formatShort(start)} a ${formatShort(end)}`;
}

/** "Esta semana", "Próxima semana", "Em 3 semanas", "Semana passada"... */
export function weekRelativeLabel(weekStart: string, todayIso: string = today()): string {
  const diffWeeks = weeksBetween(weekStartOf(todayIso), weekStart);
  if (diffWeeks === 0) return 'Esta semana';
  if (diffWeeks === 1) return 'Próxima semana';
  if (diffWeeks === -1) return 'Semana passada';
  return diffWeeks > 0 ? `Em ${diffWeeks} semanas` : `Há ${-diffWeeks} semanas`;
}

const weeksBetween = (from: string, to: string) => Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / (7 * 86400000));

// ------------------------------------------------------------ período de 7 dias (planejamento)

/**
 * Início de um período de 7 dias a mostrar: se ele passa por hoje, começa hoje
 * (hoje primeiro e os próximos embaixo); senão, fica como está.
 */
export function periodStart(start: string, todayIso: string = today()): string {
  return start <= todayIso && todayIso <= addDays(start, 6) ? todayIso : start;
}

/**
 * Nome do período de 7 dias: "Próximos dias" (começando hoje); começando numa segunda (escolhido no calendário),
 * o nome da semana ("Próxima semana"...); andando de 7 em 7 a partir de hoje, "Daqui a 1 semana",
 * "Últimos 7 dias", "Há 2 semanas"...
 */
export function periodRelativeLabel(start: string, todayIso: string = today()): string {
  if (start === todayIso) return 'Próximos dias';
  if (start === weekStartOf(start)) return weekRelativeLabel(start, todayIso);
  const diff = weeksBetween(todayIso, start);
  if (diff === -1) return 'Últimos 7 dias';
  if (diff > 0) return diff === 1 ? 'Daqui a 1 semana' : `Daqui a ${diff} semanas`;
  return `Há ${-diff} semanas`;
}

// ------------------------------------------------------------ calendário do mês

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Primeiro dia do mês da data ("2026-11-27" → "2026-11-01"). */
export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

/** Dia 1 do mês, `months` meses depois (ou antes, se negativo). */
export function addMonths(iso: string, months: number): string {
  const d = parseISODate(startOfMonth(iso));
  d.setMonth(d.getMonth() + months);
  return toISODate(d);
}

/** "Novembro de 2026". */
export function monthLabel(iso: string): string {
  const d = parseISODate(iso);
  const name = MONTHS[d.getMonth()];
  return `${name[0].toUpperCase()}${name.slice(1)} de ${d.getFullYear()}`;
}

/** Segundas-feiras das semanas que aparecem no calendário do mês (de 4 a 6). */
export function monthWeeks(iso: string): string[] {
  const first = startOfMonth(iso);
  const next = addMonths(first, 1);
  const weeks: string[] = [];
  for (let week = weekStartOf(first); week < next; week = addDays(week, 7)) weeks.push(week);
  return weeks;
}
