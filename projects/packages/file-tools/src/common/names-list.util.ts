import { basename } from 'node:path';

/** An empty list gives no note, so a summary joins only the notes that have names */
export function toNamesNote(label: string, paths: string[]): string[] {
  return paths.length === 0 ? [] : [`${label} ${toNamesList(paths)}`];
}

export function toNamesList(paths: string[]): string {
  return paths.map((path) => basename(path)).join(', ');
}
