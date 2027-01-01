export function deliveryScope(plot: string, date: string) {
  const name = plot.trim().replace(/\s+/g, ' ');
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  return { plot: name, month: date.slice(0, 7) };
}
