import { PDFArray, PDFHexString, PDFName, PDFNumber, PDFString } from '@cantoo/pdf-lib';
import type { PDFDocument, PDFPage, PDFRef } from '@cantoo/pdf-lib';
import { SIGNATURE_SIZE_BYTES } from '../../config/constants';
import type { SigningIdentity } from '../../models/signature.model';
import { createCms } from '../cms/create-cms.service';
import { readTopFieldNames } from '../signature-check/signature-fields.service';

const EMPTY_CONTENTS = '0'.repeat(SIGNATURE_SIZE_BYTES * 2);
/** The PDF puts hex text between these brackets */
const EMPTY_SIGNATURE = `<${EMPTY_CONTENTS}>`;
/** As wide as the largest offset, so the real numbers fit in its place */
const EMPTY_OFFSET = 9_999_999_999;
const EMPTY_RANGE = `${EMPTY_OFFSET} ${EMPTY_OFFSET} ${EMPTY_OFFSET}`;

const PRINT = 4;
const LOCKED = 128;
const WIDGET_FLAGS = PRINT + LOCKED;

const SIGNATURES_EXIST = 1;
const APPEND_ONLY = 2;
const FORM_FLAGS = SIGNATURES_EXIST + APPEND_ONLY;

/** The place of the signature in the file, with its brackets */
interface Gap {
  start: number;
  end: number;
}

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

function findStart(bytes: Buffer, placeholder: string, sourceLength: number): number {
  const start = bytes.indexOf(placeholder, sourceLength);
  if (start === -1) {
    throw new Error('the PDF has no room for a signature');
  }

  return start;
}

function findGap(bytes: Buffer, sourceLength: number): Gap {
  const start = findStart(bytes, EMPTY_SIGNATURE, sourceLength);

  return { start, end: start + EMPTY_SIGNATURE.length };
}

/** The range tells a reader which bytes are signed: all of them, except the gap */
function writeRange(bytes: Buffer, gap: Gap, sourceLength: number): void {
  const rangeStart = findStart(bytes, EMPTY_RANGE, sourceLength);
  const lengthAfterGap = bytes.length - gap.end;
  const range = `${gap.start} ${gap.end} ${lengthAfterGap}`;
  bytes.write(range.padEnd(EMPTY_RANGE.length), rangeStart, 'latin1');
}

function readSignedBytes(bytes: Buffer, gap: Gap): Buffer {
  const before = bytes.subarray(0, gap.start);
  const after = bytes.subarray(gap.end);

  return Buffer.concat([before, after]);
}

function writeSignature(bytes: Buffer, gap: Gap, signature: Buffer): void {
  if (signature.length > SIGNATURE_SIZE_BYTES) {
    throw new Error('the certificate is too large');
  }

  const afterBracket = gap.start + 1;
  bytes.write(signature.toString('hex'), afterBracket, 'latin1');
}

/** Writes into `bytes`. Resolves to false when the signature has no timestamp */
export async function fillSignature(bytes: Buffer, sourceLength: number, identity: SigningIdentity): Promise<boolean> {
  const gap = findGap(bytes, sourceLength);
  writeRange(bytes, gap, sourceLength);

  const signedBytes = readSignedBytes(bytes, gap);
  const { cms, timestamped } = await createCms(signedBytes, identity);
  writeSignature(bytes, gap, cms);

  return timestamped;
}
