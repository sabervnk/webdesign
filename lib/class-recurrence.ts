import {shiftDay, validClassDate} from './class-form.ts';
import type {Session} from './model.ts';

export const maxCourseDays = 366;
export type ClassRecurrence = {endDate: string; weekdays: number[]};

// Dates are local schedule days, stored as ISO dates regardless of the display calendar.
export function weeklyClassDates(startDate: string, {endDate, weekdays}: ClassRecurrence): string[] {
  if (!validClassDate(startDate) || !validClassDate(endDate) ||
      endDate < startDate || endDate > shiftDay(startDate, maxCourseDays - 1)) return [];

  const days = new Set(weekdays.filter(day => Number.isInteger(day) && day >= 0 && day <= 6));
  if (!days.size) return [];
  const dates: string[] = [];
  for (let date = startDate; date <= endDate; date = shiftDay(date, 1)) {
    if (days.has(new Date(date + 'T12:00:00Z').getUTCDay())) dates.push(date);
  }
  return dates;
}

export function recurringSessions(template: Session, dates: readonly string[]): Session[] {
  return dates.map(date => ({
    ...template,
    id: template.id + ':' + date,
    seriesId: template.id,
    date,
  }));
}
