import { describe, expect, it } from 'vitest';
import { toDocumentSections } from './document-sections.util';

/** Trimmed from the script's real output for a JPEG written with ImageIO */
const IMAGE_PROPERTIES = {
  '{JFIF}': { XDensity: 72, JFIFVersion: [1, 0, 1] },
  '{Exif}': { LensModel: 'Spike 50mm', PixelXDimension: 447, ISOSpeedRatings: [100, 200] },
  '{TIFF}': { Artist: 'Someone', Make: 'SpikeCam' },
  '{GPS}': { Latitude: 32.08, LatitudeRef: 'N', Longitude: 34.78, LongitudeRef: 'E' },
  ProfileName: 'Generic Gray Gamma 2.2 Profile',
  PixelHeight: 447,
};

/** Trimmed from the script's real output for a PDF written with PDFKit */
const PDF_PROPERTIES = {
  Title: 'Secret plan',
  Author: 'Someone',
  Creator: 'SpikeApp',
  CreationDate: '2026-12-15T00:03:20.000Z',
  Keywords: ['plan', 'secret'],
};

describe('document-sections.util', () => {
  describe('toDocumentSections', () => {
    it('should group image data by what it tells about a place, a device and a person', () => {
      const sections = toDocumentSections({ kind: 'image', properties: IMAGE_PROPERTIES });

      expect(sections).toEqual([
        {
          title: 'Location',
          fields: [
            { label: 'Latitude', value: '32.08' },
            { label: 'LatitudeRef', value: 'N' },
            { label: 'Longitude', value: '34.78' },
            { label: 'LongitudeRef', value: 'E' },
          ],
        },
        {
          title: 'Camera and author',
          fields: [
            { label: 'Artist', value: 'Someone' },
            { label: 'Make', value: 'SpikeCam' },
          ],
        },
        {
          title: 'Capture',
          fields: [
            { label: 'LensModel', value: 'Spike 50mm' },
            { label: 'PixelXDimension', value: '447' },
            { label: 'ISOSpeedRatings', value: '100, 200' },
          ],
        },
        { title: 'Description', fields: [] },
        { title: 'Lens and serial number', fields: [] },
        { title: 'PNG text', fields: [] },
      ]);
    });

    it('should show the serial number of a camera and the text fields of a PNG, which name a device and a person', () => {
      const properties = {
        '{ExifAux}': { SerialNumber: 'SN-0042', LensModel: 'Spike 50mm' },
        '{PNG}': { Author: 'Someone', Software: 'SpikeApp' },
      };

      const sections = toDocumentSections({ kind: 'image', properties });

      const shown = sections.filter(({ fields }) => fields.length > 0);
      expect(shown).toEqual([
        {
          title: 'Lens and serial number',
          fields: [
            { label: 'SerialNumber', value: 'SN-0042' },
            { label: 'LensModel', value: 'Spike 50mm' },
          ],
        },
        {
          title: 'PNG text',
          fields: [
            { label: 'Author', value: 'Someone' },
            { label: 'Software', value: 'SpikeApp' },
          ],
        },
      ]);
    });

    it('should list the PDF properties, with a list joined into one value', () => {
      const sections = toDocumentSections({ kind: 'pdf', properties: PDF_PROPERTIES });

      expect(sections).toEqual([
        {
          title: 'PDF properties',
          fields: [
            { label: 'Title', value: 'Secret plan' },
            { label: 'Author', value: 'Someone' },
            { label: 'Creator', value: 'SpikeApp' },
            { label: 'CreationDate', value: '2026-12-15T00:03:20.000Z' },
            { label: 'Keywords', value: 'plan, secret' },
          ],
        },
      ]);
    });

    it('should leave out a nested value it cannot show on one line', () => {
      const sections = toDocumentSections({ kind: 'pdf', properties: { Title: 'Plan', Outline: { depth: 2 } } });

      expect(sections).toEqual([{ title: 'PDF properties', fields: [{ label: 'Title', value: 'Plan' }] }]);
    });

    it('should give no sections for a file that is not an image or a PDF', () => {
      const sections = toDocumentSections({ kind: 'none' });

      expect(sections).toEqual([]);
    });
  });
});
