/**
 * JXA, run by osascript with the file path as its one argument. It prints JSON for `documentMetadataSchema`.
 * PDFKit goes first, because ImageIO also opens a PDF, as a picture of its first page.
 */
export const READ_DOCUMENT_METADATA_SCRIPT = `
ObjC.import('Foundation');
ObjC.import('ImageIO');
ObjC.import('PDFKit');

function readPdf(url) {
  const document = $.PDFDocument.alloc.initWithURL(url);
  if (document.isNil()) {
    return null;
  }

  const attributes = document.documentAttributes;
  return { kind: 'pdf', properties: attributes.isNil() ? {} : ObjC.deepUnwrap(attributes) };
}

function readImage(url) {
  const source = $.CGImageSourceCreateWithURL(url, $());
  const properties = $.CGImageSourceCopyPropertiesAtIndex(source, 0, $());
  const unwrapped = ObjC.deepUnwrap(ObjC.castRefToObject(properties));

  return unwrapped ? { kind: 'image', properties: unwrapped } : null;
}

function run(argv) {
  const url = $.NSURL.fileURLWithPath(argv[0]);
  const found = readPdf(url) || readImage(url) || { kind: 'none' };

  return JSON.stringify(found);
}
`;
