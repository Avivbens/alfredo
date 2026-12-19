import type { ChangeResult, LockedEntry, Selection, SortedFile } from '../../models/change-password.model';
import { readPdfState } from '../pdf/pdf.service';
import { readZipState } from '../zip/zip-decrypt.service';

function isLocked(file: SortedFile): file is LockedEntry {
  return file.kind === 'locked';
}

function isLeftOut(file: SortedFile): file is ChangeResult {
  return file.kind !== 'locked';
}

async function sortPdf(path: string): Promise<SortedFile> {
  const state = await readPdfState(path);
  switch (state) {
    case 'encrypted': {
      return { kind: 'locked', path, format: 'pdf' };
    }
    case 'plain': {
      return { kind: 'not-encrypted', path };
    }
    case 'none': {
      return { kind: 'unsupported', path };
    }
  }
}

/** The zip check runs in-process, so it goes first: the PDF check starts osascript */
async function sortFile(path: string): Promise<SortedFile> {
  const state = await readZipState(path);
  switch (state) {
    case 'encrypted': {
      return { kind: 'locked', path, format: 'zip' };
    }
    case 'plain': {
      return { kind: 'not-encrypted', path };
    }
    case 'unreadable': {
      return sortPdf(path);
    }
  }
}

export async function sortSelection(paths: string[]): Promise<Selection> {
  const sorted = await Promise.all(paths.map(sortFile));
  const locked = sorted.filter(isLocked);
  const leftOut = sorted.filter(isLeftOut);

  return { locked, leftOut };
}
