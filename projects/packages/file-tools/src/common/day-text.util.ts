import { format } from 'date-fns';

export function toDayText(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}
