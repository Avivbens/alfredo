import { PDFDocument } from '@cantoo/pdf-lib';
import type { SigningIdentity } from '../../models/signature.model';
import { readSignatures } from '../signature-check/signature-check.service';
import { addEmptySignature, fillSignature } from './signature-space.service';
import { allowsNoChanges, hasCompressedTable } from './source-pdf.service';

export class LockedPdfError extends Error {
  constructor() {
    super('its author allows no changes');
  }
}

export interface SignedPdf {
  bytes: Buffer;
  timestamped: boolean;
}

/** The new signature goes after the source bytes, so the signatures that the PDF already has stay valid */
export async function signPdf(source: Buffer, identity: SigningIdentity): Promise<SignedPdf> {
  const document = await PDFDocument.load(source, { forIncrementalUpdate: true, updateMetadata: false });
  if (allowsNoChanges(document)) {
    throw new LockedPdfError();
  }

  const useObjectStreams = hasCompressedTable(source);
  addEmptySignature(document);
  const saved = await document.save({ useObjectStreams, updateFieldAppearances: false });
  const bytes = Buffer.from(saved);
  const timestamped = await fillSignature(bytes, source.length, identity);

  const signatures = await readSignatures(bytes);
  const own = signatures.at(-1);
  const keepsSource = bytes.subarray(0, source.length).equals(source);
  if (!keepsSource || own?.kind !== 'checked' || own.content !== 'unchanged') {
    throw new Error('the signed copy did not pass its own check');
  }

  return { bytes, timestamped };
}
