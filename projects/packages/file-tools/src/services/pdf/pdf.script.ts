import { toJxaScript } from '../../common/jxa-script.util';
import type { JxaValue } from '../../models/jxa.model';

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

/** The same unlock and owner checks as `writeUnlockedCopy`, with no write */
function printPasswordCheck(argv: string[], password: string): string {
  ObjC.import('Foundation');
  ObjC.import('PDFKit');

  const OWNER_PERMISSIONS = 2;

  const source = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]));
  if (source.isNil()) {
    return 'failed';
  }

  if (!source.unlockWithPassword(password)) {
    return 'wrong-password';
  }

  if (Number(source.permissionsStatus) !== OWNER_PERMISSIONS) {
    return 'owner-needed';
  }

  return 'valid';
}

/**
 * A write of the unlocked document keeps its encryption, so the pages, the outline and the attributes move into a new one.
 * Only the owner password decrypts: a user password gives the right to open the file, not to remove its protection.
 */
function writeUnlockedCopy(argv: string[], password: string, newPassword?: string): string {
  ObjC.import('Foundation');
  ObjC.import('PDFKit');

  /** The value of PDFDocumentPermissionsOwner */
  const OWNER_PERMISSIONS = 2;

  const source = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]));
  if (source.isNil()) {
    return 'failed';
  }

  if (!source.unlockWithPassword(password)) {
    return 'wrong-password';
  }

  if (Number(source.permissionsStatus) !== OWNER_PERMISSIONS) {
    return 'owner-needed';
  }

  const plain = $.PDFDocument.alloc.init;
  const pageCount = Number(source.pageCount);
  for (let index = 0; index < pageCount; index++) {
    plain.insertPageAtIndex(source.pageAtIndex(index), index);
  }

  if (!source.outlineRoot.isNil()) {
    plain.outlineRoot = source.outlineRoot;
  }

  plain.documentAttributes = source.documentAttributes;

  const destination = $.NSURL.fileURLWithPath(argv[1]);
  if (newPassword === undefined) {
    return plain.writeToURL(destination) ? 'written' : 'failed';
  }

  const options = { PDFDocumentUserPasswordOption: newPassword, PDFDocumentOwnerPasswordOption: newPassword };
  return plain.writeToURLWithOptions(destination, $(options)) ? 'written' : 'failed';
}

/** JXA, run by osascript with the path. It prints `none` for a file that is not a PDF, else `plain` or `encrypted` */
export const READ_PDF_STATE_SCRIPT = toJxaScript(printPdfState);

/** JXA, run by osascript with the source and the destination path. It prints `written` or `failed` */
export function toEncryptPdfScript(password: string): string {
  return toJxaScript(writeEncryptedPdf, password);
}

/**
 * JXA, run by osascript with the source and the destination path.
 * It prints `written`, `wrong-password`, `owner-needed` or `failed`.
 */
export function toDecryptPdfScript(password: string): string {
  return toJxaScript(writeUnlockedCopy, password);
}

/** JXA, run by osascript with the path. It prints `valid`, `wrong-password`, `owner-needed` or `failed` */
export function toCheckPdfPasswordScript(password: string): string {
  return toJxaScript(printPasswordCheck, password);
}

/**
 * JXA, run by osascript with the source and the destination path.
 * It prints `written`, `wrong-password`, `owner-needed` or `failed`.
 */
export function toChangePdfPasswordScript(oldPassword: string, newPassword: string): string {
  return toJxaScript(writeUnlockedCopy, oldPassword, newPassword);
}
