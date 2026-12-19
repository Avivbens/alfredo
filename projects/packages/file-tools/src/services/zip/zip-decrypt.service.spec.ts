import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BlobReader, Uint8ArrayWriter, ZipReader, ZipWriter } from '@zip.js/zip.js';
import type { Entry, FileEntry } from '@zip.js/zip.js';
import type { ZipSource } from '../../models/zip-source.model';
import { readZipState, verifyZipPassword, writeChangedZip, writeDecryptedZip } from './zip-decrypt.service';
import { writeEncryptedZip } from './zip-writer.service';

const PASSWORD = 'correct-horse';
const NEW_PASSWORD = 'battery-staple';
const REPORT_TEXT = 'Quarterly report\n';
/** Even seconds, since a zip's DOS time field only holds even seconds */
const OLD_DATE = new Date('2020-01-02T03:04:06Z');
const NEW_DATE = new Date('2026-11-22T10:20:30Z');

async function readEntries(path: string): Promise<Entry[]> {
  const data = await readFile(path);
  const reader = new ZipReader(new BlobReader(new Blob([data])));
  const entries = await reader.getEntries();
  await reader.close();

  return entries;
}

function isFileEntry(entry: Entry): entry is FileEntry {
  return !entry.directory;
}

/** No password is passed, so a read fails if the entry is still encrypted */
async function readPlainContent(entries: Entry[], name: string): Promise<Buffer> {
  const entry = entries.filter(isFileEntry).find(({ filename }) => filename === name);
  if (!entry) {
    throw new Error(`no file entry named ${name}`);
  }

  const bytes = await entry.getData(new Uint8ArrayWriter());
  return Buffer.from(bytes);
}

async function readLockedContent(entries: Entry[], name: string, password: string): Promise<Buffer> {
  const entry = entries.filter(isFileEntry).find(({ filename }) => filename === name);
  if (!entry) {
    throw new Error(`no file entry named ${name}`);
  }

  const bytes = await entry.getData(new Uint8ArrayWriter(), { password });
  return Buffer.from(bytes);
}

/** Stored (level 0), so a copy that packs the entry again would show as deflated */
async function writeStoredAesZip(path: string): Promise<void> {
  const target = new Uint8ArrayWriter();
  const writer = new ZipWriter(target, { password: PASSWORD, encryptionStrength: 3 });
  const content = new Blob([REPORT_TEXT]).stream();
  await writer.add('Report.txt', content, { level: 0 });
  const bytes = await writer.close();

  await writeFile(path, bytes);
}

/** ZipCrypto is what macOS `zip -e` and older tools write */
async function writeZipCryptoZip(path: string): Promise<void> {
  const target = new Uint8ArrayWriter();
  const writer = new ZipWriter(target, { password: PASSWORD, zipCrypto: true });
  const content = new Blob([REPORT_TEXT]).stream();
  await writer.add('Report.txt', content);
  const bytes = await writer.close();

  await writeFile(path, bytes);
}

async function writePlainZip(path: string): Promise<void> {
  const target = new Uint8ArrayWriter();
  const writer = new ZipWriter(target);
  const content = new Blob([REPORT_TEXT]).stream();
  await writer.add('Report.txt', content);
  const bytes = await writer.close();

  await writeFile(path, bytes);
}

describe('zip-decrypt.service', () => {
  let dir: string;
  let out: string;
  let encrypted: string;
  let binary: Buffer;
  let sources: ZipSource[];

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'file-tools-decrypt-'));
    out = join(dir, 'out');
    encrypted = join(dir, 'Archive.zip');
    binary = randomBytes(64 * 1024);
    await mkdir(join(dir, 'Photos'));
    await mkdir(out);
    await writeFile(join(dir, 'Report.txt'), REPORT_TEXT);
    await writeFile(join(dir, 'Photos', 'image.bin'), binary);
    sources = [
      {
        kind: 'file',
        entryName: 'Report.txt',
        sourcePath: join(dir, 'Report.txt'),
        size: REPORT_TEXT.length,
        lastModDate: OLD_DATE,
        mode: 0o100755,
      },
      { kind: 'directory', entryName: 'Photos/', lastModDate: OLD_DATE, mode: 0o40755 },
      {
        kind: 'file',
        entryName: 'Photos/image.bin',
        sourcePath: join(dir, 'Photos', 'image.bin'),
        size: binary.length,
        lastModDate: NEW_DATE,
        mode: 0o100644,
      },
    ];
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('readZipState', () => {
    it('should report a password-protected zip as encrypted', async () => {
      await writeEncryptedZip(sources, encrypted, PASSWORD);

      const state = await readZipState(encrypted);

      expect(state).toBe('encrypted');
    });

    it('should report a zip without a password as plain', async () => {
      const plain = join(dir, 'Plain.zip');
      await writePlainZip(plain);

      const state = await readZipState(plain);

      expect(state).toBe('plain');
    });

    it.each(['Report.txt', 'Photos', 'missing.zip'])('should report %s as unreadable', async (name) => {
      const state = await readZipState(join(dir, name));

      expect(state).toBe('unreadable');
    });
  });

  describe('writeDecryptedZip', () => {
    it('should write a zip that opens without a password', async () => {
      const destination = join(out, 'Archive decrypted.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD);

      const outcome = await writeDecryptedZip(encrypted, destination, PASSWORD);

      const entries = await readEntries(destination);
      const report = await readPlainContent(entries, 'Report.txt');
      const image = await readPlainContent(entries, 'Photos/image.bin');
      expect(outcome).toBe('decrypted');
      expect(entries.map(({ encrypted: locked }) => locked)).toEqual([false, false, false]);
      expect(report.toString()).toBe(REPORT_TEXT);
      expect(image.equals(binary)).toBe(true);
    });

    it('should keep each entry name, date and permissions', async () => {
      const destination = join(out, 'Archive decrypted.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD);

      await writeDecryptedZip(encrypted, destination, PASSWORD);

      const entries = await readEntries(destination);
      const kept = entries.map(({ filename, lastModDate, unixMode }) => ({ filename, lastModDate, unixMode }));
      expect(kept).toEqual([
        { filename: 'Report.txt', lastModDate: OLD_DATE, unixMode: 0o100755 },
        { filename: 'Photos/', lastModDate: OLD_DATE, unixMode: 0o40755 },
        { filename: 'Photos/image.bin', lastModDate: NEW_DATE, unixMode: 0o100644 },
      ]);
    });

    it('should unwrap a zip with hidden names, so the output holds the files directly', async () => {
      const destination = join(out, 'Archive decrypted.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD, { hideNames: true });

      const outcome = await writeDecryptedZip(encrypted, destination, PASSWORD);

      const entries = await readEntries(destination);
      const image = await readPlainContent(entries, 'Photos/image.bin');
      expect(outcome).toBe('decrypted');
      expect(entries.map(({ filename }) => filename)).toEqual(['Report.txt', 'Photos/', 'Photos/image.bin']);
      expect(image.equals(binary)).toBe(true);
    });

    it.each([false, true])('should report a wrong password and write nothing (hidden names: %s)', async (hideNames) => {
      const destination = join(out, 'Archive decrypted.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD, { hideNames });

      const outcome = await writeDecryptedZip(encrypted, destination, 'wrong-password');

      const left = await readdir(out);
      expect(outcome).toBe('wrong-password');
      expect(left).toEqual([]);
    });
  });

  describe('verifyZipPassword', () => {
    it.each([false, true])('should accept the password of the zip (hidden names: %s)', async (hideNames) => {
      await writeEncryptedZip(sources, encrypted, PASSWORD, { hideNames });

      const valid = await verifyZipPassword(encrypted, PASSWORD);

      expect(valid).toBe(true);
    });

    it.each([false, true])('should refuse a wrong password (hidden names: %s)', async (hideNames) => {
      await writeEncryptedZip(sources, encrypted, PASSWORD, { hideNames });

      const valid = await verifyZipPassword(encrypted, 'wrong-password');

      expect(valid).toBe(false);
    });
  });

  describe('writeChangedZip', () => {
    it('should write a copy that only the new password opens, with the same content', async () => {
      const destination = join(out, 'Archive new password.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD);

      await writeChangedZip(encrypted, destination, PASSWORD, NEW_PASSWORD);

      const entries = await readEntries(destination);
      const report = await readLockedContent(entries, 'Report.txt', NEW_PASSWORD);
      const image = await readLockedContent(entries, 'Photos/image.bin', NEW_PASSWORD);
      const newValid = await verifyZipPassword(destination, NEW_PASSWORD);
      const oldValid = await verifyZipPassword(destination, PASSWORD);
      expect(report.toString()).toBe(REPORT_TEXT);
      expect(image.equals(binary)).toBe(true);
      expect(newValid).toBe(true);
      expect(oldValid).toBe(false);
    });

    it('should encrypt every file entry with AES-256', async () => {
      const destination = join(out, 'Archive new password.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD);

      await writeChangedZip(encrypted, destination, PASSWORD, NEW_PASSWORD);

      const entries = await readEntries(destination);
      const files = entries.filter(isFileEntry);
      expect(files.map(({ encrypted: locked, zipCrypto }) => ({ locked, zipCrypto }))).toEqual([
        { locked: true, zipCrypto: false },
        { locked: true, zipCrypto: false },
      ]);
      expect(files.map(({ extraFieldAES }) => extraFieldAES?.strength)).toEqual([3, 3]);
    });

    it('should keep each entry name, date and permissions', async () => {
      const destination = join(out, 'Archive new password.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD);

      await writeChangedZip(encrypted, destination, PASSWORD, NEW_PASSWORD);

      const entries = await readEntries(destination);
      const kept = entries.map(({ filename, lastModDate, unixMode }) => ({ filename, lastModDate, unixMode }));
      expect(kept).toEqual([
        { filename: 'Report.txt', lastModDate: OLD_DATE, unixMode: 0o100755 },
        { filename: 'Photos/', lastModDate: OLD_DATE, unixMode: 0o40755 },
        { filename: 'Photos/image.bin', lastModDate: NEW_DATE, unixMode: 0o100644 },
      ]);
    });

    it('should keep the names hidden, so the copy still holds only the encrypted Contents.zip', async () => {
      const destination = join(out, 'Archive new password.zip');
      const decrypted = join(out, 'Archive decrypted.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD, { hideNames: true });

      await writeChangedZip(encrypted, destination, PASSWORD, NEW_PASSWORD);
      await writeDecryptedZip(destination, decrypted, NEW_PASSWORD);

      const entries = await readEntries(destination);
      const inner = await readEntries(decrypted);
      const image = await readPlainContent(inner, 'Photos/image.bin');
      expect(
        entries.map(({ filename, encrypted: locked, compressionMethod }) => ({ filename, locked, compressionMethod })),
      ).toEqual([{ filename: 'Contents.zip', locked: true, compressionMethod: 0 }]);
      expect(inner.map(({ filename }) => filename)).toEqual(['Report.txt', 'Photos/', 'Photos/image.bin']);
      expect(image.equals(binary)).toBe(true);
    });

    it('should move the compressed bytes of an AES entry as they are, so a big zip is not packed again', async () => {
      const destination = join(out, 'Archive new password.zip');
      await writeStoredAesZip(encrypted);

      await writeChangedZip(encrypted, destination, PASSWORD, NEW_PASSWORD);

      const entries = await readEntries(destination);
      const report = await readLockedContent(entries, 'Report.txt', NEW_PASSWORD);
      expect(
        entries.map(({ compressionMethod, extraFieldAES }) => ({
          compressionMethod,
          strength: extraFieldAES?.strength,
        })),
      ).toEqual([{ compressionMethod: 0, strength: 3 }]);
      expect(report.toString()).toBe(REPORT_TEXT);
    });

    it('should turn a ZipCrypto zip into AES-256', async () => {
      const destination = join(out, 'Archive new password.zip');
      await writeZipCryptoZip(encrypted);

      await writeChangedZip(encrypted, destination, PASSWORD, NEW_PASSWORD);

      const entries = await readEntries(destination);
      const report = await readLockedContent(entries, 'Report.txt', NEW_PASSWORD);
      expect(entries.map(({ zipCrypto, extraFieldAES }) => ({ zipCrypto, strength: extraFieldAES?.strength }))).toEqual(
        [{ zipCrypto: false, strength: 3 }],
      );
      expect(report.toString()).toBe(REPORT_TEXT);
    });

    it('should leave the source as it was', async () => {
      const destination = join(out, 'Archive new password.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD);
      const before = await readFile(encrypted);

      await writeChangedZip(encrypted, destination, PASSWORD, NEW_PASSWORD);

      const after = await readFile(encrypted);
      expect(after.equals(before)).toBe(true);
    });

    it('should write nothing when the old password is wrong', async () => {
      const destination = join(out, 'Archive new password.zip');
      await writeEncryptedZip(sources, encrypted, PASSWORD);

      const writing = writeChangedZip(encrypted, destination, 'wrong-password', NEW_PASSWORD);

      await expect(writing).rejects.toThrow();
      const left = await readdir(out);
      expect(left).toEqual([]);
    });
  });
});
