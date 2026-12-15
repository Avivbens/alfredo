import { basename } from 'node:path';
import type { HashedFile } from '../models/checksum-result.model';
import { toItemsLabel } from './items-label.util';
import { toNamesList } from './names-list.util';

/** One file gives the bare hash, ready to compare. Several files give `shasum` lines, so each hash keeps its name */
export function toChecksumText(hashed: HashedFile[]): string {
  const [only] = hashed;
  if (hashed.length === 1 && only) {
    return only.hash;
  }

  return hashed.map(({ hash, path }) => `${hash}  ${basename(path)}`).join('\n');
}

export function toChecksumSummary(hashed: HashedFile[], skippedPaths: string[]): string {
  const skippedNames = toNamesList(skippedPaths);
  if (hashed.length === 0) {
    return `Couldn't read ${skippedNames}`;
  }

  const [only] = hashed;
  const subject = hashed.length === 1 && only ? basename(only.path) : toItemsLabel(hashed.length);
  const summary = `Copied the SHA-256 of ${subject}`;
  if (skippedPaths.length === 0) {
    return summary;
  }

  return `${summary} - skipped ${skippedNames}`;
}
