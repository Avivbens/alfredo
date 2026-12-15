import { basename } from 'node:path';

export function toNamesList(paths: string[]): string {
  return paths.map((path) => basename(path)).join(', ');
}
