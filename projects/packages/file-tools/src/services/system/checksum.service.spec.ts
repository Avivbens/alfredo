import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hashFile } from './checksum.service';

/** `printf 'Quarterly report\n' | shasum -a 256` */
const REPORT_HASH = '7963fca1db03d266a23e07389d2e5c14daf332b960300f39db337b8fbbd53a78';

describe('checksum.service', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'file-tools-checksum-'));
    await mkdir(join(dir, 'Photos'));
    await writeFile(join(dir, 'Report.txt'), 'Quarterly report\n');
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('hashFile', () => {
    it('should give the same hash as shasum', async () => {
      const path = join(dir, 'Report.txt');

      const result = await hashFile(path);

      expect(result).toEqual({ kind: 'hashed', path, hash: REPORT_HASH });
    });

    it.each(['Photos', 'gone.txt'])('should skip %s, which is not a readable file', async (name) => {
      const path = join(dir, name);

      const result = await hashFile(path);

      expect(result).toEqual({ kind: 'skipped', path });
    });
  });
});
