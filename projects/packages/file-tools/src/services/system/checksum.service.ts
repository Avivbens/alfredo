import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import type { ChecksumResult } from '../../models/checksum-result.model';

/** A folder or an unreadable file is skipped, so one bad item does not stop the rest */
export async function hashFile(path: string): Promise<ChecksumResult> {
  try {
    const hasher = createHash('sha256');
    const content = createReadStream(path);
    await pipeline(content, hasher);

    return { kind: 'hashed', path, hash: hasher.digest('hex') };
  } catch {
    return { kind: 'skipped', path };
  }
}
