import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { writeCleanCopies } from './clean-copy.service';

/** Mocked because CI runs on Linux, which has no `xattr`. The copy itself is real */
const { execFileAsync, writeCleanDocument } = vi.hoisted(() => ({
  execFileAsync: vi.fn(),
  writeCleanDocument: vi.fn(),
}));
vi.mock('./document-clean.service', () => ({ writeCleanDocument }));
vi.mock('node:child_process', () => ({
  execFile: Object.assign(vi.fn(), { [Symbol.for('nodejs.util.promisify.custom')]: execFileAsync }),
}));

describe('clean-copy.service', () => {
  let dir: string;

  beforeEach(async () => {
    execFileAsync.mockReset();
    execFileAsync.mockResolvedValue({ stdout: '', stderr: '' });
    writeCleanDocument.mockReset();
    writeCleanDocument.mockResolvedValue('none');
    dir = await mkdtemp(join(tmpdir(), 'file-tools-clean-'));
    await mkdir(join(dir, 'Trip'));
    await mkdir(join(dir, 'Work'));
    await writeFile(join(dir, 'Trip', 'photo.jpg'), 'trip photo');
    await writeFile(join(dir, 'Work', 'photo.jpg'), 'work photo');
    await writeFile(join(dir, 'Trip', 'plan.pdf'), 'plan');
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('writeCleanCopies', () => {
    it('should copy every file into one Clean Files folder next to the first item', async () => {
      const sources = [join(dir, 'Trip', 'photo.jpg'), join(dir, 'Trip', 'plan.pdf')];

      const { folder, results } = await writeCleanCopies(sources);

      const copies = await readdir(folder);
      expect(folder).toBe(join(dir, 'Trip', 'Clean Files'));
      expect(copies.sort()).toEqual(['photo.jpg', 'plan.pdf']);
      expect(results.map(({ kind }) => kind)).toEqual(['cleaned', 'cleaned']);
    });

    it('should clear the extended attributes of each copy, never of the original', async () => {
      const source = join(dir, 'Trip', 'photo.jpg');

      const { folder } = await writeCleanCopies([source]);

      expect(execFileAsync.mock.calls).toEqual([['/usr/bin/xattr', ['-c', join(folder, 'photo.jpg')]]]);
    });

    it('should not copy an image or a PDF over the clean file that the script wrote', async () => {
      const source = join(dir, 'Trip', 'photo.jpg');
      writeCleanDocument.mockImplementation(async (_source: string, destination: string) => {
        await writeFile(destination, 'clean pixels');
        return 'image';
      });

      const { folder } = await writeCleanCopies([source]);

      const copy = await readFile(join(folder, 'photo.jpg'), 'utf8');
      expect(writeCleanDocument).toHaveBeenCalledWith(source, join(folder, 'photo.jpg'));
      expect(copy).toBe('clean pixels');
      expect(execFileAsync.mock.calls).toEqual([['/usr/bin/xattr', ['-c', join(folder, 'photo.jpg')]]]);
    });

    it('should keep no copy of an image or a PDF that the script could not write clean, not even a partial one', async () => {
      const sources = [join(dir, 'Trip', 'photo.jpg'), join(dir, 'Trip', 'plan.pdf')];
      writeCleanDocument.mockImplementationOnce(async (_source: string, destination: string) => {
        await writeFile(destination, 'half an image');
        return 'failed';
      });

      const { folder, results } = await writeCleanCopies(sources);

      const copies = await readdir(folder);
      expect(results).toEqual([
        { kind: 'failed', path: sources[0] },
        { kind: 'cleaned', path: sources[1] },
      ]);
      expect(copies).toEqual(['plan.pdf']);
    });

    it('should keep both files when two of them share a name', async () => {
      const sources = [join(dir, 'Trip', 'photo.jpg'), join(dir, 'Work', 'photo.jpg')];

      const { folder } = await writeCleanCopies(sources);

      const second = await readFile(join(folder, 'photo 2.jpg'), 'utf8');
      expect(second).toBe('work photo');
    });

    it('should not reuse a Clean Files folder from an earlier run', async () => {
      await mkdir(join(dir, 'Trip', 'Clean Files'));

      const { folder } = await writeCleanCopies([join(dir, 'Trip', 'photo.jpg')]);

      expect(folder).toBe(join(dir, 'Trip', 'Clean Files 2'));
    });

    it('should skip a folder and leave no empty Clean Files folder behind', async () => {
      const { results } = await writeCleanCopies([join(dir, 'Trip')]);

      const left = await readdir(dir);
      expect(results).toEqual([{ kind: 'skipped', path: join(dir, 'Trip') }]);
      expect(left.sort()).toEqual(['Trip', 'Work']);
    });

    it('should clear a read-only copy and give it back the mode of its source, because xattr cannot change a read-only file', async () => {
      const source = join(dir, 'Trip', 'photo.jpg');
      await chmod(source, 0o444);
      const modesDuringCall: number[] = [];
      execFileAsync.mockImplementation(async (_bin: string, [, path = '']: string[]) => {
        const { mode } = await stat(path);
        modesDuringCall.push(mode & 0o777);
        return { stdout: '', stderr: '' };
      });

      const { folder, results } = await writeCleanCopies([source]);

      const { mode } = await stat(join(folder, 'photo.jpg'));
      expect(results).toEqual([{ kind: 'cleaned', path: source }]);
      expect(modesDuringCall).toEqual([0o644]);
      expect(mode & 0o777).toBe(0o444);
    });

    it('should report a copy whose attributes it could not clear as failed and go on to the next file', async () => {
      execFileAsync.mockRejectedValueOnce(new Error('xattr: Permission denied'));
      const sources = [join(dir, 'Trip', 'photo.jpg'), join(dir, 'Trip', 'plan.pdf')];

      const { folder, results } = await writeCleanCopies(sources);

      const copies = await readdir(folder);
      expect(results).toEqual([
        { kind: 'failed', path: sources[0] },
        { kind: 'cleaned', path: sources[1] },
      ]);
      expect(copies).toEqual(['plan.pdf']);
    });

    it('should leave no Clean Files folder behind when every file failed, so no folder claims clean copies', async () => {
      execFileAsync.mockRejectedValue(new Error('xattr: Permission denied'));

      const { results } = await writeCleanCopies([join(dir, 'Trip', 'photo.jpg')]);

      const left = await readdir(join(dir, 'Trip'));
      expect(results).toEqual([{ kind: 'failed', path: join(dir, 'Trip', 'photo.jpg') }]);
      expect(left.sort()).toEqual(['photo.jpg', 'plan.pdf']);
    });
  });
});
