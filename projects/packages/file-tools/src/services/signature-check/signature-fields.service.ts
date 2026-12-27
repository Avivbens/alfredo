import { PDFArray, PDFDict, PDFHexString, PDFName, PDFString } from '@cantoo/pdf-lib';
import type { PDFDocument, PDFObject } from '@cantoo/pdf-lib';

const FIELD_TYPE = PDFName.of('FT');
const SIGNATURE_TYPE = PDFName.of('Sig');

function toDicts(owner: PDFDict | undefined, key: string): PDFDict[] {
  const list = owner?.lookup(PDFName.of(key));
  if (!(list instanceof PDFArray)) {
    return [];
  }

  const items = list.asArray().map((_item, index) => list.lookup(index));
  return items.filter((item): item is PDFDict => item instanceof PDFDict);
}

function getForm(document: PDFDocument): PDFDict | undefined {
  const form = document.catalog.lookup(PDFName.of('AcroForm'));

  return form instanceof PDFDict ? form : undefined;
}

/** A field without a type has the type of its parent. `visited` stops a damaged form whose fields point back to each other */
function collectValues(field: PDFDict, parentType: PDFObject | undefined, visited: Set<PDFDict>): PDFDict[] {
  if (visited.has(field)) {
    return [];
  }

  visited.add(field);
  const type = field.lookup(FIELD_TYPE) ?? parentType;
  const value = field.lookup(PDFName.of('V'));
  const own = type === SIGNATURE_TYPE && value instanceof PDFDict ? [value] : [];
  const nested = toDicts(field, 'Kids').flatMap((kid) => collectValues(kid, type, visited));

  return [...own, ...nested];
}

/** pdf-lib has its own list of fields, but it throws on a field that has no type */
export function findSignatureValues(document: PDFDocument): PDFDict[] {
  const visited = new Set<PDFDict>();
  const form = getForm(document);

  return toDicts(form, 'Fields').flatMap((field) => collectValues(field, undefined, visited));
}

export function readTopFieldNames(document: PDFDocument): string[] {
  const form = getForm(document);
  const names = toDicts(form, 'Fields').map((field) => field.lookup(PDFName.of('T')));

  return names
    .filter((name) => name instanceof PDFString || name instanceof PDFHexString)
    .map((name) => name.decodeText());
}
