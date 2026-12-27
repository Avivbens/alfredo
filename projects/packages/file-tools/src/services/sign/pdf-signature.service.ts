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

/** The space goes after the source bytes, so the signatures that the PDF already has stay valid */
async function appendSignatureSpace(source: Buffer): Promise<Buffer> {
  const document = await PDFDocument.load(source, { forIncrementalUpdate: true, updateMetadata: false });
  if (allowsNoChanges(document)) {
    throw new LockedPdfError();
  }

  addEmptySignature(document);
  const useObjectStreams = hasCompressedTable(source);
  const saved = await document.save({ useObjectStreams, updateFieldAppearances: false });

  return Buffer.from(saved);
}

async function isSignedCorrectly(signed: Buffer, source: Buffer): Promise<boolean> {
  const keepsSource = signed.subarray(0, source.length).equals(source);
  const signatures = await readSignatures(signed);
  const newest = signatures.at(-1);

  return keepsSource && newest?.kind === 'checked' && newest.content === 'unchanged';
}

export async function signPdf(source: Buffer, identity: SigningIdentity): Promise<SignedPdf> {
  const bytes = await appendSignatureSpace(source);
  const timestamped = await fillSignature(bytes, source.length, identity);

  const correct = await isSignedCorrectly(bytes, source);
  if (!correct) {
    throw new Error('the signed copy did not pass its own check');
  }

  return { bytes, timestamped };
}
