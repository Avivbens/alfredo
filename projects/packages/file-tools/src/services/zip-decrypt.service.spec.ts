import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BlobReader, Uint8ArrayWriter, ZipReader, ZipWriter } from '@zip.js/zip.js';
import type { Entry, FileEntry } from '@zip.js/zip.js';
import type { ZipSource } from '../models/zip-source.model';
import { readZipState, writeDecryptedZip } from './zip-decrypt.service';
import { writeEncryptedZip } from './zip-writer.service';

const PASSWORD = 'correct-horse';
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
});
