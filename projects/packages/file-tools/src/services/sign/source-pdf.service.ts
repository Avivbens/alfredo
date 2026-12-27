import { PDFArray, PDFDict, PDFName, PDFNumber } from '@cantoo/pdf-lib';
import type { PDFDocument } from '@cantoo/pdf-lib';

/** Enough for `xref`, or for the object number before a compressed table */
const TABLE_START_LENGTH = 40;
const NO_CHANGES = 1;

/** A certified PDF can forbid every change, and one more signature would then break the certification */
export function allowsNoChanges(document: PDFDocument): boolean {
  const permissions = document.catalog.lookupMaybe(PDFName.of('Perms'), PDFDict);
  const certification = permissions?.lookupMaybe(PDFName.of('DocMDP'), PDFDict);
  const references = certification?.lookupMaybe(PDFName.of('Reference'), PDFArray);
  const reference = references?.lookupMaybe(0, PDFDict);
  const params = reference?.lookupMaybe(PDFName.of('TransformParams'), PDFDict);
  const permission = params?.lookupMaybe(PDFName.of('P'), PDFNumber);

  return permission?.asNumber() === NO_CHANGES;
}

/**
 * A PDF has a classic or a compressed object table, and the added part must use the same kind.
 * Preview does not follow a classic table back to a compressed one, so it would show blank pages.
 */
export function hasCompressedTable(source: Buffer): boolean {
  const tailStart = Math.max(source.lastIndexOf('startxref'), 0);
  const tail = source.toString('latin1', tailStart);
  const [, offset = ''] = /^startxref\s+(\d+)/.exec(tail) ?? [];
  const start = Number(offset);
  const table = source.toString('latin1', start, start + TABLE_START_LENGTH).trimStart();
  if (offset !== '' && table.startsWith('xref')) {
    return false;
  }

  if (offset !== '' && /^\d+\s+\d+\s+obj/.test(table)) {
    return true;
  }

  throw new Error('the object table of the PDF is damaged');
}
