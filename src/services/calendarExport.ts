import type { Recipe } from '../types/recipe';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function toUtcCompact(d: Date): string {
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  );
}

function getNextMealSlot(hour = 18): { start: Date; end: Date } {
  const start = new Date();
  if (start.getHours() >= hour) {
    start.setDate(start.getDate() + 1);
  }
  start.setHours(hour, 0, 0, 0);
  const end = new Date(start.getTime() + 45 * 60 * 1000);
  return { start, end };
}

function buildDescription(recipe: Recipe): string {
  const lines = [
    `Recipe: ${recipe.title}`,
    recipe.creator ? `Creator: ${recipe.creator}` : '',
    recipe.sourceUrl ? `Source: ${recipe.sourceUrl}` : '',
    '',
    'Ingredients:',
    ...recipe.ingredients.slice(0, 15).map((i) => `- ${i}`),
  ];
  return lines.filter((l) => l !== undefined).join('\n').trim();
}

export function openRecipeInGoogleCalendar(recipe: Recipe): void {
  const { start, end } = getNextMealSlot(18);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Cook: ${recipe.title}`,
    dates: `${toUtcCompact(start)}/${toUtcCompact(end)}`,
    details: buildDescription(recipe),
  });
  window.open(`https://calendar.google.com/calendar/render?${params.toString()}`, '_blank', 'noopener,noreferrer');
}

export function downloadRecipeIcs(recipe: Recipe): void {
  const { start, end } = getNextMealSlot(18);
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SavorDeck//Meal Planner//EN',
    'BEGIN:VEVENT',
    `UID:savordeck-${recipe.id}@savordeck.app`,
    `DTSTAMP:${toUtcCompact(new Date())}`,
    `DTSTART:${toUtcCompact(start)}`,
    `DTEND:${toUtcCompact(end)}`,
    `SUMMARY:${esc(`Cook: ${recipe.title}`)}`,
    `DESCRIPTION:${esc(buildDescription(recipe))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${recipe.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'meal'}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
