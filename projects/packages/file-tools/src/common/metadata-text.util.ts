import { MAX_DIALOG_LINES } from '../config/constants';
import type { MetadataSection } from '../models/metadata.model';

function toSectionLines({ title, fields }: MetadataSection): string[] {
  const fieldLines = fields.map(({ label, value }) => `${label}: ${value}`);

  return ['', title, ...fieldLines];
}

export function toMetadataText(fileName: string, sections: MetadataSection[]): string {
  const filled = sections.filter(({ fields }) => fields.length > 0);
  if (filled.length === 0) {
    return `${fileName}\n\nNo metadata found`;
  }

  const lines = filled.flatMap(toSectionLines);
  return [fileName, ...lines].join('\n');
}

export function toDialogText(fullText: string): string {
  const lines = fullText.split('\n');
  if (lines.length <= MAX_DIALOG_LINES) {
    return fullText;
  }

  const shown = lines.slice(0, MAX_DIALOG_LINES);
  const hiddenCount = lines.length - MAX_DIALOG_LINES;
  return [...shown, '', `${hiddenCount} more lines - press Copy for all`].join('\n');
}
