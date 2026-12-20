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
export function weekRelativeLabel(weekStart: string): string {
  const current = weekStartOf(today());
  const diffWeeks = Math.round(
    (parseISODate(weekStart).getTime() - parseISODate(current).getTime()) / (7 * 86400000),
  );
  if (diffWeeks === 0) return 'Esta semana';
  if (diffWeeks === 1) return 'Próxima semana';
  if (diffWeeks === -1) return 'Semana passada';
  return diffWeeks > 0 ? `Em ${diffWeeks} semanas` : `Há ${-diffWeeks} semanas`;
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
