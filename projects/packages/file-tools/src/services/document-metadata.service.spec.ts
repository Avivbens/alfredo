import { beforeEach, describe, expect, it, vi } from 'vitest';
import { READ_DOCUMENT_METADATA_SCRIPT } from './document-metadata.script';
import { readDocumentMetadata } from './document-metadata.service';

const { runAppleScript } = vi.hoisted(() => ({ runAppleScript: vi.fn() }));
vi.mock('@alfredo/run-applescript', () => ({ runAppleScript }));

describe('document-metadata.service', () => {
  beforeEach(() => {
    runAppleScript.mockReset();
  });

  describe('READ_DOCUMENT_METADATA_SCRIPT', () => {
    it('should be source that a JavaScript engine can parse, because it is built from a function at load time', () => {
      expect(() => new Function(READ_DOCUMENT_METADATA_SCRIPT)).not.toThrow();
    });
  });

  describe('readDocumentMetadata', () => {
    it('should hand the path to the script as an argument, so it is never part of the script text', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"none"}');

      await readDocumentMetadata('/t/it"s.pdf');

      expect(runAppleScript).toHaveBeenCalledWith(READ_DOCUMENT_METADATA_SCRIPT, {
        language: 'JavaScript',
        args: ['/t/it"s.pdf'],
      });
    });

    it('should parse what the script prints', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"pdf","properties":{"Title":"Secret plan"}}');

      const metadata = await readDocumentMetadata('/t/plan.pdf');

      expect(metadata).toEqual({ kind: 'pdf', properties: { Title: 'Secret plan' } });
    });

    it('should reject an answer of an unknown kind', async () => {
      runAppleScript.mockResolvedValueOnce('{"kind":"video"}');

      const reading = readDocumentMetadata('/t/clip.mov');

      await expect(reading).rejects.toThrow();
    });
  });
});
