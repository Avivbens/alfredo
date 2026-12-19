import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WRITE_CLEAN_DOCUMENT_SCRIPT } from './document-clean.script';
import { writeCleanDocument } from './document-clean.service';

const { runAppleScript } = vi.hoisted(() => ({ runAppleScript: vi.fn() }));
vi.mock('@alfredo/run-applescript', () => ({ runAppleScript }));

describe('document-clean.service', () => {
  beforeEach(() => {
    runAppleScript.mockReset();
  });

  describe('WRITE_CLEAN_DOCUMENT_SCRIPT', () => {
    it('should be source that a JavaScript engine can parse, because it is built from a function at load time', () => {
      expect(() => new Function(WRITE_CLEAN_DOCUMENT_SCRIPT)).not.toThrow();
    });
  });

  describe('writeCleanDocument', () => {
    it('should hand both paths to the script as arguments, so they are never part of the script text', async () => {
      runAppleScript.mockResolvedValueOnce('image');

      const kind = await writeCleanDocument('/t/it"s.jpg', '/t/Clean Files/it"s.jpg');

      expect(kind).toBe('image');
      expect(runAppleScript).toHaveBeenCalledWith(WRITE_CLEAN_DOCUMENT_SCRIPT, {
        language: 'JavaScript',
        args: ['/t/it"s.jpg', '/t/Clean Files/it"s.jpg'],
      });
    });

    it('should pass on that the script could not write a clean copy', async () => {
      runAppleScript.mockResolvedValueOnce('failed');

      const kind = await writeCleanDocument('/t/locked.pdf', '/t/Clean Files/locked.pdf');

      expect(kind).toBe('failed');
    });

    it('should reject an answer of an unknown kind', async () => {
      runAppleScript.mockResolvedValueOnce('video');

      const writing = writeCleanDocument('/t/clip.mov', '/t/Clean Files/clip.mov');

      await expect(writing).rejects.toThrow();
    });
  });
});
