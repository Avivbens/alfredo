import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showMetadata } from './metadata-dialog.service';

const { showDialog, copyToClipboard, readMetadata } = vi.hoisted(() => ({
  showDialog: vi.fn(),
  copyToClipboard: vi.fn(),
  readMetadata: vi.fn(),
}));
vi.mock('@alfredo/dialog', () => ({ showDialog }));
vi.mock('@alfredo/clipboard', () => ({ copyToClipboard }));
vi.mock('./metadata.service', () => ({ readMetadata }));

const FULL_TEXT = 'installer.dmg\n\nExtended attributes\nQuarantine: Safari';

describe('metadata-dialog.service', () => {
  let dir: string;
  let file: string;

  beforeEach(async () => {
    vi.resetAllMocks();
    readMetadata.mockResolvedValue([
      { title: 'Extended attributes', fields: [{ label: 'Quarantine', value: 'Safari' }] },
    ]);
    dir = await mkdtemp(join(tmpdir(), 'file-tools-metadata-'));
    file = join(dir, 'installer.dmg');
    await mkdir(join(dir, 'Photos'));
    await writeFile(file, '');
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('showMetadata', () => {
    it('should show the metadata with Close as the default button', async () => {
      showDialog.mockResolvedValueOnce({ button: 'Close', text: '' });

      const line = await showMetadata(file);

      expect(line).toBeNull();
      expect(showDialog).toHaveBeenCalledWith({
        title: 'File Tools',
        message: FULL_TEXT,
        buttons: ['Copy', 'Close'],
        defaultButton: 'Close',
      });
      expect(copyToClipboard).not.toHaveBeenCalled();
    });

    it('should copy the full text on Copy', async () => {
      showDialog.mockResolvedValueOnce({ button: 'Copy', text: '' });

      const line = await showMetadata(file);

      expect(line).toBe('Copied the metadata of installer.dmg');
      expect(copyToClipboard).toHaveBeenCalledWith(FULL_TEXT);
    });

    it('should give a failure as the line of its file, so the next file still gets its dialog', async () => {
      readMetadata.mockRejectedValueOnce(new Error('osascript timed out'));

      const line = await showMetadata(file);

      expect(line).toBe("Couldn't show the metadata of installer.dmg - osascript timed out");
      expect(showDialog).not.toHaveBeenCalled();
    });

    it.each(['Photos', 'gone.txt'])('should skip %s without a dialog', async (name) => {
      const line = await showMetadata(join(dir, name));

      expect(line).toBe(`Skipped ${name} - not a file`);
      expect(showDialog).not.toHaveBeenCalled();
    });
  });
});
