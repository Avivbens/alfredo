/** JXA, run by osascript with the path. It prints `none` for a file that is not a PDF, else `plain` or `encrypted` */
export const READ_PDF_STATE_SCRIPT = `
ObjC.import('Foundation');
ObjC.import('PDFKit');

function run(argv) {
  const source = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]));
  if (source.isNil()) {
    return 'none';
  }

  return source.isEncrypted ? 'encrypted' : 'plain';
}
`;

/**
 * JXA, run by osascript with the source and the destination path, after a line that sets PASSWORD.
 * It prints `written` or `failed`. PDFKit writes AES-128, the strongest key that it offers.
 * One password is both the user and the owner password, so the person who can open the copy can also decrypt it.
 */
export const ENCRYPT_PDF_SCRIPT = `
ObjC.import('Foundation');
ObjC.import('PDFKit');

function run(argv) {
  const source = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]));
  if (source.isNil() || source.isEncrypted) {
    return 'failed';
  }

  const options = { PDFDocumentUserPasswordOption: PASSWORD, PDFDocumentOwnerPasswordOption: PASSWORD };
  const written = source.writeToURLWithOptions($.NSURL.fileURLWithPath(argv[1]), $(options));

  return written ? 'written' : 'failed';
}
`;
