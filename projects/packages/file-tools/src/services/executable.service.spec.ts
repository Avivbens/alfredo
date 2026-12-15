import { chmod, mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeExecutable } from './executable.service';

const PERMISSION_BITS = 0o777;

async function readPermissions(path: string): Promise<number> {
  const stats = await stat(path);

  return stats.mode & PERMISSION_BITS;
}

describe('executable.service', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'file-tools-executable-'));
    await mkdir(join(dir, 'bin'));
    await writeFile(join(dir, 'install.sh'), '#!/bin/sh\n');
    await chmod(join(dir, 'install.sh'), 0o640);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('makeExecutable', () => {
    it('should add the execute bits and keep the other permissions', async () => {
      const path = join(dir, 'install.sh');

      const result = await makeExecutable(path);

      const permissions = await readPermissions(path);
      expect(result).toEqual({ path, changed: true });
      expect(permissions).toBe(0o751);
    });

    it.each(['bin', 'gone.sh'])('should skip %s, which is not a file', async (name) => {
      const path = join(dir, name);

      const result = await makeExecutable(path);

      expect(result).toEqual({ path, changed: false });
    });
  });
});
