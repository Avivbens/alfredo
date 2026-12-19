export const ARCHIVE_NAME = 'Archive.zip';
/** The plain inner zip that the Hide file names setting wraps in the encrypted one */
export const CONTENTS_NAME = 'Contents.zip';
export const DECRYPTED_SUFFIX = 'decrypted';
export const ENCRYPTED_SUFFIX = 'encrypted';
export const NEW_PASSWORD_SUFFIX = 'new password';
export const CLEAN_FOLDER_NAME = 'Clean Files';
/** A macOS dialog grows past the screen with a long message, so the dialog shows the first lines and Copy gives all */
export const MAX_DIALOG_LINES = 25;

/** The full path, so another `xattr` on PATH (pip installs one) cannot run in its place */
export const XATTR_BIN = '/usr/bin/xattr';

export const DIALOG_TITLE = 'File Tools';

/** WinZip AES derives its key with only 1,000 PBKDF2 rounds, so a short password is cheap to guess */
export const MIN_PASSWORD_LENGTH = 8;

/** PDFKit writes no file for a password outside ASCII, and it uses only the first 32 characters of a longer one */
export const MAX_PDF_PASSWORD_LENGTH = 32;

export const SKIPPED_NAMES = ['.DS_Store'];

/** 256 MiB under 4 GiB: deflate grows incompressible data slightly, and a non-ZIP64 entry that crosses 4 GiB fails at the end */
export const ZIP64_THRESHOLD = 0xf0000000;
