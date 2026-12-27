import { PDFArray, PDFHexString, PDFName, PDFNumber, PDFString } from '@cantoo/pdf-lib';
import type { PDFDocument, PDFPage, PDFRef } from '@cantoo/pdf-lib';
import { SIGNATURE_SIZE_BYTES } from '../../config/constants';
import type { SigningIdentity } from '../../models/signature.model';
import { createCms } from '../cms/create-cms.service';
import { readTopFieldNames } from '../signature-check/signature-fields.service';

const EMPTY_CONTENTS = '0'.repeat(SIGNATURE_SIZE_BYTES * 2);
/** As wide as the largest offset, so the real numbers fit in its place */
const EMPTY_OFFSET = 9_999_999_999;
const EMPTY_RANGE = `${EMPTY_OFFSET} ${EMPTY_OFFSET} ${EMPTY_OFFSET}`;

const PRINT = 4;
const LOCKED = 128;
const WIDGET_FLAGS = PRINT + LOCKED;

const SIGNATURES_EXIST = 1;
const APPEND_ONLY = 2;
const FORM_FLAGS = SIGNATURES_EXIST + APPEND_ONLY;

function toFreeFieldName(takenNames: string[]): string {
  for (let count = 1; ; count++) {
    const name = `Signature${count}`;
    if (!takenNames.includes(name)) {
      return name;
    }
  }
}

/** `page.node.addAnnot` also rewrites the content list of the page, and a strict checker then rejects earlier signatures */
function addWidget(document: PDFDocument, page: PDFPage, widget: PDFRef): void {
  const key = PDFName.of('Annots');
  const existing = page.node.lookupMaybe(key, PDFArray)?.asArray() ?? [];
  const annotations = document.context.obj([...existing, widget]);
  page.node.set(key, annotations);
}

export function addEmptySignature(document: PDFDocument): void {
  const { context } = document;
  const form = document.catalog.getOrCreateAcroForm();
  const takenNames = readTopFieldNames(document);
  const fieldName = toFreeFieldName(takenNames);
  const page = document.getPage(0);

  const value = context.obj({
    Type: 'Sig',
    Filter: 'Adobe.PPKLite',
    SubFilter: 'ETSI.CAdES.detached',
    ByteRange: [0, EMPTY_OFFSET, EMPTY_OFFSET, EMPTY_OFFSET],
    Contents: PDFHexString.of(EMPTY_CONTENTS),
    M: PDFString.fromDate(new Date()),
  });
  const widget = context.obj({
    Type: 'Annot',
    Subtype: 'Widget',
    FT: 'Sig',
    Rect: [0, 0, 0, 0],
    V: context.register(value),
    T: PDFString.of(fieldName),
    F: WIDGET_FLAGS,
    P: page.ref,
  });
  const widgetRef = context.register(widget);

  addWidget(document, page, widgetRef);
  form.addField(widgetRef);
  form.dict.set(PDFName.of('SigFlags'), PDFNumber.of(FORM_FLAGS));
}

/** Writes into `bytes`. Resolves to false when the signature has no timestamp */
export async function fillSignature(bytes: Buffer, sourceLength: number, identity: SigningIdentity): Promise<boolean> {
  const gapStart = bytes.indexOf(`<${EMPTY_CONTENTS}>`, sourceLength);
  const rangeStart = bytes.indexOf(EMPTY_RANGE, sourceLength);
  if (gapStart === -1 || rangeStart === -1) {
    throw new Error('the PDF has no room for a signature');
  }

  const gapEnd = gapStart + EMPTY_CONTENTS.length + 2;
  const range = `${gapStart} ${gapEnd} ${bytes.length - gapEnd}`;
  bytes.write(range.padEnd(EMPTY_RANGE.length), rangeStart, 'latin1');

  const data = Buffer.concat([bytes.subarray(0, gapStart), bytes.subarray(gapEnd)]);
  const { cms, timestamped } = await createCms(data, identity);
  if (cms.length > SIGNATURE_SIZE_BYTES) {
    throw new Error('the certificate is too large');
  }

  bytes.write(cms.toString('hex'), gapStart + 1, 'latin1');
  return timestamped;
}
