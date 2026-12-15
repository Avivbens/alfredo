import { describe, expect, it } from 'vitest';
import { checkPassword, checkPdfPassword } from './password.util';

describe('password.util', () => {
  describe('checkPassword', () => {
    it.each([
      ['short', undefined, 'too-short'],
      ['1234567', undefined, 'too-short'],
      ['12345678', undefined, null],
      ['long-enough', 'long-enougH', 'mismatch'],
      ['long-enough', 'long-enough', null],
    ])('should rate %j confirmed as %j as %j', (first, second, expected) => {
      const issue = checkPassword(first, second);

      expect(issue).toBe(expected);
    });
  });

  describe('checkPdfPassword', () => {
    it.each([
      ['correct-horse "quoted" \\ 9', null],
      ['a'.repeat(32), null],
      ['a'.repeat(33), 'pdf-too-long'],
      ['pässwörd-long', 'pdf-not-ascii'],
      ['סיסמה-ארוכה', 'pdf-not-ascii'],
      ['pass 🔑 key', 'pdf-not-ascii'],
    ])('should rate %j as %j, because PDFKit refuses or cuts such a password', (password, expected) => {
      const issue = checkPdfPassword(password);

      expect(issue).toBe(expected);
    });
  });
});
