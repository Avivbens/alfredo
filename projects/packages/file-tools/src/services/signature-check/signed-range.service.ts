import { PDFArray, PDFName, PDFNumber } from '@cantoo/pdf-lib';
import type { PDFDict } from '@cantoo/pdf-lib';

const HEX_IN_BRACKETS = /^<[\da-f\s]*>$/i;

interface SignedRange {
  data: Buffer;
  end: number;
}

/** The signed bytes are all bytes from 0 to `end`, except the gap that holds the signature */
interface ByteRange {
  gapStart: number;
  gapEnd: number;
  end: number;
}

function readNumbers(value: PDFDict): number[] {
  const range = value.lookupMaybe(PDFName.of('ByteRange'), PDFArray);
  const items = range?.asArray() ?? [];

  return items.filter((item) => item instanceof PDFNumber).map((item) => item.asNumber());
}

/** The PDF gives four numbers: the start and the length of the part before the gap, then of the part after it */
function readByteRange(value: PDFDict, fileLength: number): ByteRange | null {
  const numbers = readNumbers(value);
  if (numbers.length !== 4 || !numbers.every(Number.isSafeInteger)) {
    return null;
  }

  const [start = -1, gapStart = -1, gapEnd = -1, lengthAfterGap = -1] = numbers;
  const end = gapEnd + lengthAfterGap;
  const startsWithFile = start === 0 && gapStart > 0;
  const hasGap = gapEnd > gapStart;
  const endsInFile = lengthAfterGap > 0 && end <= fileLength;
  if (!startsWithFile || !hasGap || !endsInFile) {
    return null;
  }

  return { gapStart, gapEnd, end };
}

/** Nobody signed the gap, so any other content in it would be a change that the check does not see */
function holdsOnlySignature(gap: string, signature: Uint8Array): boolean {
  if (!HEX_IN_BRACKETS.test(gap)) {
    return false;
  }

  const hex = gap.slice(1, -1).replace(/\s/g, '');
  return Buffer.from(hex, 'hex').equals(signature);
}

/** Returns null when the range does not cover the file as it must, and then nobody may trust the signature */
export function readSignedRange(bytes: Buffer, value: PDFDict, signature: Uint8Array): SignedRange | null {
  const range = readByteRange(value, bytes.length);
  if (!range) {
    return null;
  }

  const { gapStart, gapEnd, end } = range;
  const gap = bytes.toString('latin1', gapStart, gapEnd);
  if (!holdsOnlySignature(gap, signature)) {
    return null;
  }

  const beforeGap = bytes.subarray(0, gapStart);
  const afterGap = bytes.subarray(gapEnd, end);
  return { data: Buffer.concat([beforeGap, afterGap]), end };
}
