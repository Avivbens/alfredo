import { toItemsLabel } from './items-label.util';
import { toNamesList } from './names-list.util';

export function toExecutableSummary(changedCount: number, skippedPaths: string[]): string {
  const skippedNames = toNamesList(skippedPaths);
  if (changedCount === 0) {
    return `Couldn't make ${skippedNames} executable`;
  }

  const summary = `Made ${toItemsLabel(changedCount)} executable`;
  if (skippedPaths.length === 0) {
    return summary;
  }

  return `${summary} - skipped ${skippedNames}`;
}
