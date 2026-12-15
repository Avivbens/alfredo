import { MAX_PDF_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../config/constants';

export type PasswordIssue = 'too-short' | 'mismatch' | 'pdf-not-ascii' | 'pdf-too-long';

const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;

export const PASSWORD_ISSUE_TEXT: Record<PasswordIssue, string> = {
  'too-short': `Use at least ${MIN_PASSWORD_LENGTH} characters`,
  mismatch: "Passwords didn't match",
  'pdf-not-ascii': 'A PDF password takes only English letters, digits and symbols',
  'pdf-too-long': `A PDF password takes at most ${MAX_PDF_PASSWORD_LENGTH} characters`,
};

export function checkPassword(first: string, second?: string): PasswordIssue | null {
  if (first.length < MIN_PASSWORD_LENGTH) {
    return 'too-short';
  }

  if (second !== undefined && second !== first) {
    return 'mismatch';
  }

  return null;
}

export function checkPdfPassword(password: string): PasswordIssue | null {
  if (!PRINTABLE_ASCII.test(password)) {
    return 'pdf-not-ascii';
  }

  if (password.length > MAX_PDF_PASSWORD_LENGTH) {
    return 'pdf-too-long';
  }

  return null;
}
