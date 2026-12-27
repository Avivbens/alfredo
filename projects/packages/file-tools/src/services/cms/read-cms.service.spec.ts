import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSignatureFixtures } from '../../testing/signature-fixtures';
import { readCms } from './read-cms.service';

const DATA = Buffer.from('Rental contract');
const OTHER_DATA = Buffer.from('Rental contracT');

describe('read-cms.service', () => {
  let fixtures: ReturnType<typeof createSignatureFixtures>;

  beforeAll(() => {
    fixtures = createSignatureFixtures();
  });

  afterAll(() => {
    fixtures.remove();
  });

  describe('readCms', () => {
    it.each(['sha256', 'sha384', 'sha512'])('should check a %s signature of another tool', async (hash) => {
      const cms = fixtures.signDetached(DATA, 'rsa', '-md', hash);

      const same = await readCms(cms, DATA);
      const changed = await readCms(cms, OTHER_DATA);

      expect(same.kind).toBe('valid');
      expect(changed).toEqual({ kind: 'invalid' });
    });

    it.each([
      ['the hash SHA-1', 'rsa', ['-md', 'sha1'], 'SHA-1'],
      ['the hash SHA-224', 'rsa', ['-md', 'sha224'], 'SHA-224'],
      ['the hash SHA3-256', 'rsa', ['-md', 'sha3-256'], 'hash 2.16.840.1.101.3.4.2.8'],
      ['the curve secp256k1', 'koblitz', ['-md', 'sha256'], 'key ec secp256k1'],
      ['a streamed encoding', 'rsa', ['-md', 'sha256', '-stream'], 'streamed encoding'],
      ['no certificate of the signer', 'rsa', ['-md', 'sha256', '-nocerts'], 'no signer certificate'],
    ] as const)('should not call a good signature invalid because of %s', async (_case, name, options, type) => {
      const cms = fixtures.signDetached(DATA, name, ...options);

      const reading = await readCms(cms, DATA);

      expect(reading).toEqual({ kind: 'unsupported', type });
    });
  });
});
