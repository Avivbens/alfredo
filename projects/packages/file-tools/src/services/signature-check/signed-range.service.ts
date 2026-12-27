import { PDFArray, PDFName, PDFNumber } from '@cantoo/pdf-lib';
import type { PDFDict } from '@cantoo/pdf-lib';

interface SignedRange {
  data: Buffer;
  end: number;
}

function readRangeNumbers(value: PDFDict): number[] {
  const range = value.lookupMaybe(PDFName.of('ByteRange'), PDFArray);
  const items = range?.asArray() ?? [];

  return items.filter((item) => item instanceof PDFNumber).map((item) => item.asNumber());
}

/**
 * The range may leave out only the signature itself.
 * A wider gap would hide changed bytes from the check, so the gap must hold exactly the signature that is checked.
 */
export function readSignedRange(bytes: Buffer, value: PDFDict, contents: Uint8Array): SignedRange | null {
  const numbers = readRangeNumbers(value);
  const [start, gapStart = -1, gapEnd = -1, length = -1] = numbers;
  const end = gapEnd + length;
  const ordered = start === 0 && gapStart > 0 && gapEnd > gapStart && length > 0 && end <= bytes.length;
  if (numbers.length !== 4 || !numbers.every(Number.isSafeInteger) || !ordered) {
    return null;
  }

  const gap = bytes.toString('latin1', gapStart, gapEnd);
  const isHexString = /^<[\da-f\s]*>$/i.test(gap);
  const hex = gap.slice(1, -1).replace(/\s/g, '');
  const gapBytes = Buffer.from(hex, 'hex');
  if (!isHexString || !gapBytes.equals(contents)) {
    return null;
  }

  const data = Buffer.concat([bytes.subarray(0, gapStart), bytes.subarray(gapEnd, end)]);
  return { data, end };
}
