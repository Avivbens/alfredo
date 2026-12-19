import { toJxaScript } from '../../common/jxa-script.util';
import type { JxaValue } from '../../models/jxa.model';

declare const $: JxaValue;
declare const ObjC: JxaValue;

/** PDFKit goes first, because ImageIO also opens a PDF, as a picture of its first page */
function printDocumentMetadata(argv: string[]): string {
  ObjC.import('Foundation');
  ObjC.import('ImageIO');
  ObjC.import('PDFKit');

  function readPdf(url: JxaValue): object | null {
    const document = $.PDFDocument.alloc.initWithURL(url);
    if (document.isNil()) {
      return null;
    }

    const attributes = document.documentAttributes;
    return { kind: 'pdf', properties: attributes.isNil() ? {} : ObjC.deepUnwrap(attributes) };
  }

  function readImage(url: JxaValue): object | null {
    const source = $.CGImageSourceCreateWithURL(url, $());
    const properties = $.CGImageSourceCopyPropertiesAtIndex(source, 0, $());
    const unwrapped = ObjC.deepUnwrap(ObjC.castRefToObject(properties));

    return unwrapped ? { kind: 'image', properties: unwrapped } : null;
  }

  const url = $.NSURL.fileURLWithPath(argv[0]);
  const found = readPdf(url) || readImage(url) || { kind: 'none' };

  return JSON.stringify(found);
}

/** JXA, run by osascript with the file path as its one argument. It prints JSON for `documentMetadataSchema` */
export const READ_DOCUMENT_METADATA_SCRIPT = toJxaScript(printDocumentMetadata);
