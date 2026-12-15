import { describe, expect, it } from 'vitest';
import { MAX_DIALOG_LINES } from '../config/constants';
import { toDialogText, toMetadataText } from './metadata-text.util';

describe('metadata-text.util', () => {
  describe('toMetadataText', () => {
    it('should list each section under the file name', () => {
      const text = toMetadataText('installer.dmg', [
        { title: 'Extended attributes', fields: [{ label: 'Quarantine', value: 'Safari' }] },
        { title: 'Image', fields: [{ label: 'Camera', value: 'SpikeCam' }] },
      ]);

      expect(text).toBe('installer.dmg\n\nExtended attributes\nQuarantine: Safari\n\nImage\nCamera: SpikeCam');
    });

    it('should leave out a section with no fields', () => {
      const text = toMetadataText('notes.txt', [
        { title: 'Extended attributes', fields: [] },
        { title: 'Image', fields: [{ label: 'Camera', value: 'SpikeCam' }] },
      ]);

      expect(text).toBe('notes.txt\n\nImage\nCamera: SpikeCam');
    });

    it('should say so when the file has no metadata', () => {
      const text = toMetadataText('notes.txt', [{ title: 'Extended attributes', fields: [] }]);

      expect(text).toBe('notes.txt\n\nNo metadata found');
    });
  });

  describe('toDialogText', () => {
    it('should keep a short text as it is', () => {
      const text = toDialogText('notes.txt\n\nNo metadata found');

      expect(text).toBe('notes.txt\n\nNo metadata found');
    });

    it('should cut a long text and point to Copy, since a dialog cannot scroll', () => {
      const lines = Array.from({ length: MAX_DIALOG_LINES + 3 }, (_, line) => `Field ${line}: value`);

      const text = toDialogText(lines.join('\n'));

      const shown = text.split('\n');
      expect(shown).toHaveLength(MAX_DIALOG_LINES + 2);
      expect(shown.at(-1)).toBe('3 more lines - press Copy for all');
    });
  });
});
