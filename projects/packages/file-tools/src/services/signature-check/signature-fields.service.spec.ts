import { beforeEach, describe, expect, it } from 'vitest';
import { PDFDocument, PDFName, PDFString } from '@cantoo/pdf-lib';
import type { PDFObject } from '@cantoo/pdf-lib';
import { findSignatureValues, readTopFieldNames } from './signature-fields.service';

describe('signature-fields.service', () => {
  let document: PDFDocument;

  function setFields(fields: PDFObject[]): void {
    document.catalog.set(PDFName.of('AcroForm'), document.context.obj({ Fields: fields }));
  }

  beforeEach(async () => {
    document = await PDFDocument.create();
  });

  describe('findSignatureValues', () => {
    it('should find a signature whose type is on the parent field', () => {
      const { context } = document;
      const value = context.obj({ Type: 'Sig' });
      const kid = context.register(context.obj({ T: PDFString.of('kid'), V: context.register(value) }));
      const widget = context.register(context.obj({ Subtype: 'Widget' }));
      const parent = context.obj({ FT: 'Sig', T: PDFString.of('parent'), Kids: [kid, widget] });
      setFields([context.register(parent)]);

      const values = findSignatureValues(document);

      expect(values).toEqual([value]);
    });

    it('should skip a field with no type, and an empty signature field', () => {
      const { context } = document;
      const noType = context.obj({ T: PDFString.of('odd'), V: context.obj({ Type: 'Sig' }) });
      const empty = context.obj({ FT: 'Sig', T: PDFString.of('sign here') });
      setFields([context.register(noType), context.register(empty)]);

      const values = findSignatureValues(document);

      expect(values).toEqual([]);
    });

    it('should stop at a field that is its own child', () => {
      const { context } = document;
      const value = context.obj({ Type: 'Sig' });
      const loop = context.obj({ FT: 'Sig', V: value });
      const reference = context.register(loop);
      loop.set(PDFName.of('Kids'), context.obj([reference]));
      setFields([reference]);

      const values = findSignatureValues(document);

      expect(values).toEqual([value]);
    });

    it('should find nothing in a PDF with no form', () => {
      const values = findSignatureValues(document);

      expect(values).toEqual([]);
    });
  });

  describe('readTopFieldNames', () => {
    it('should read the names, and skip a field that has none', () => {
      const { context } = document;
      const named = context.register(context.obj({ T: PDFString.of('Signature1') }));
      const nameless = context.register(context.obj({}));
      setFields([named, nameless]);

      const names = readTopFieldNames(document);

      expect(names).toEqual(['Signature1']);
    });
  });
});
