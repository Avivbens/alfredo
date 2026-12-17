import { toJxaScript } from '../common/jxa-script.util';
import type { JxaValue } from '../models/jxa.model';

declare const $: JxaValue;
declare const ObjC: JxaValue;

function printPdfState(argv: string[]): string {
  ObjC.import('Foundation');
  ObjC.import('PDFKit');

  const source = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]));
  if (source.isNil()) {
    return 'none';
  }

  return source.isEncrypted ? 'encrypted' : 'plain';
}

/**
 * PDFKit writes AES-128, the strongest key that it offers.
 * One password is both the user and the owner password, so the person who can open the copy can also decrypt it.
 */
function writeEncryptedPdf(argv: string[], password: string): string {
  ObjC.import('Foundation');
  ObjC.import('PDFKit');

  const source = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]));
  if (source.isNil() || source.isEncrypted) {
    return 'failed';
  }

  const options = { PDFDocumentUserPasswordOption: password, PDFDocumentOwnerPasswordOption: password };
  const written = source.writeToURLWithOptions($.NSURL.fileURLWithPath(argv[1]), $(options));

  return written ? 'written' : 'failed';
}

/** JXA, run by osascript with the path. It prints `none` for a file that is not a PDF, else `plain` or `encrypted` */
export const READ_PDF_STATE_SCRIPT = toJxaScript(printPdfState);

/** JXA, run by osascript with the source and the destination path. It prints `written` or `failed` */
export function toEncryptPdfScript(password: string): string {
  return toJxaScript(writeEncryptedPdf, password);
}
