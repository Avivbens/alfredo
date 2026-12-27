import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { findFreePath, toPartialPath, toSuffixedName } from '../../common/output-path.util';
import { SIGNED_SUFFIX } from '../../config/constants';
import type { SignResult, SigningIdentity } from '../../models/signature.model';
import { LockedPdfError, signPdf } from './pdf-signature.service';

/** The copy gets its final name only after it is read back, so a cut-off write never looks like a signed PDF */
async function writeCopy(destination: string, bytes: Buffer): Promise<void> {
  const partial = toPartialPath(destination);

  try {
    await writeFile(partial, bytes);
    const written = await readFile(partial);
    if (!written.equals(bytes)) {
      throw new Error('the signed copy was not written completely');
    }

    await rename(partial, destination);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
}

async function signOne(path: string, identity: SigningIdentity): Promise<SignResult> {
  try {
    const source = await readFile(path);
    const { bytes, timestamped } = await signPdf(source, identity);
    const signedName = toSuffixedName(path, SIGNED_SUFFIX);
    const destination = await findFreePath(dirname(path), signedName);
    await writeCopy(destination, bytes);

    return { kind: 'signed', path, destination, timestamped };
  } catch (error) {
    return { kind: error instanceof LockedPdfError ? 'locked' : 'failed', path };
  }
}

/** One at a time: two selected PDFs can share a name, and each copy must see the names taken before it */
export async function signAll(paths: string[], identity: SigningIdentity): Promise<SignResult[]> {
  const results: SignResult[] = [];
  for (const path of paths) {
    const result = await signOne(path, identity);
    results.push(result);
  }

  return results;
}
