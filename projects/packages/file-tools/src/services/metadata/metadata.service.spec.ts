import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readMetadata } from './metadata.service';

const { readDocumentMetadata, readExtendedAttributes } = vi.hoisted(() => ({
  readDocumentMetadata: vi.fn(),
  readExtendedAttributes: vi.fn(),
}));
vi.mock('./document-metadata.service', () => ({ readDocumentMetadata }));
vi.mock('./extended-attributes.service', () => ({ readExtendedAttributes }));

const ATTRIBUTES = { title: 'Extended attributes', fields: [{ label: 'Quarantine', value: 'Safari' }] };

describe('metadata.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    readExtendedAttributes.mockResolvedValue(ATTRIBUTES);
  });

  describe('readMetadata', () => {
    it('should put the data inside the file before the macOS attributes around it', async () => {
      readDocumentMetadata.mockResolvedValue({ kind: 'pdf', properties: { Author: 'Someone' } });

      const sections = await readMetadata('/t/plan.pdf');

      expect(sections).toEqual([
        { title: 'PDF properties', fields: [{ label: 'Author', value: 'Someone' }] },
        ATTRIBUTES,
      ]);
    });

    it('should give only the attributes for another file type', async () => {
      readDocumentMetadata.mockResolvedValue({ kind: 'none' });

      const sections = await readMetadata('/t/notes.txt');

      expect(sections).toEqual([ATTRIBUTES]);
    });
  });
});
