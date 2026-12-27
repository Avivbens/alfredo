import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';

export const CERTIFICATE_PASSWORD = 'correct-horse';
export const SIGNER_EMAIL = 'dana@example.com';
export const OCSP_URL = 'http://ocsp.example.com/';

const LEAF_EXTENSIONS = `
[signer]
subjectAltName=email:${SIGNER_EMAIL}
keyUsage=critical,digitalSignature
extendedKeyUsage=emailProtection
basicConstraints=CA:FALSE
authorityInfoAccess=OCSP;URI:${OCSP_URL}
[responder]
keyUsage=critical,digitalSignature
extendedKeyUsage=OCSPSigning
basicConstraints=CA:FALSE
[tsa]
keyUsage=critical,digitalSignature
extendedKeyUsage=critical,timeStamping
basicConstraints=CA:FALSE
[ts_config]
serial=serial
crypto_device=builtin
signer_digest=sha256
default_policy=1.2.3.4.1
digests=sha256
accuracy=secs:1
ess_cert_id_chain=no
ess_cert_id_alg=sha256
`;

interface OcspReplyOptions {
  /** `rsa` is a customer of the issuer, and `stranger` made its own responder certificate. Neither may answer */
  signer: 'ca' | 'responder' | 'rsa' | 'stranger';
  revoked?: boolean;
  /** The certificate that the reply is about */
  about?: 'rsa' | 'ec';
}

interface SignatureFixtures {
  rsa: Buffer;
  ec: Buffer;
  /** Answers a timestamp request in the way a public server does */
  replyToTimestamp: (request: ArrayBuffer) => Uint8Array<ArrayBuffer>;
  /** Answers a revocation request in the way an issuer does */
  replyToOcsp: (request: ArrayBuffer, options: OcspReplyOptions) => Uint8Array<ArrayBuffer>;
  issueCertificate: (subject: string) => Buffer;
  /** Resolves to null when the local `openssl` is too old for an option */
  exportBundle: (password: string, ...options: string[]) => Buffer | null;
  /** A detached signature by `openssl`, so the check meets signatures that File Tools did not make */
  signDetached: (data: Buffer, name: 'rsa' | 'koblitz', ...options: string[]) => Buffer;
  remove: () => void;
}

/** Made at test time, so no private key is in the repository and no certificate expires there */
export function createSignatureFixtures(): SignatureFixtures {
  const dir = mkdtempSync(join(tmpdir(), 'file-tools-signature-'));
  const run = (...args: string[]) => execFileSync('openssl', args, { cwd: dir, stdio: 'pipe' });

  function issue(name: string, section: string, keyArgs: string[], subject = `/CN=${SIGNER_EMAIL}`): void {
    run('genpkey', ...keyArgs, '-out', `${name}.key`);
    run('req', '-new', '-key', `${name}.key`, '-subj', subject, '-out', `${name}.csr`);
    const issuer = ['-CA', 'ca.pem', '-CAkey', 'ca.key', '-CAcreateserial'];
    const extensions = ['-extfile', 'extensions', '-extensions', section];
    run('x509', '-req', '-in', `${name}.csr`, ...issuer, ...extensions, '-days', '365', '-out', `${name}.pem`);
  }

  function bundle(name: string): Buffer {
    const files = ['-inkey', `${name}.key`, '-in', `${name}.pem`, '-certfile', 'ca.pem', '-out', `${name}.p12`];
    run('pkcs12', '-export', ...files, '-passout', `pass:${CERTIFICATE_PASSWORD}`);

    return readFileSync(join(dir, `${name}.p12`));
  }

  writeFileSync(join(dir, 'extensions'), LEAF_EXTENSIONS);
  writeFileSync(join(dir, 'serial'), '01');
  const rootFiles = ['-keyout', 'ca.key', '-out', 'ca.pem'];
  run('req', '-x509', '-newkey', 'rsa:2048', '-nodes', ...rootFiles, '-days', '3650', '-subj', '/O=Test Authority');

  const rsaKey = ['-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:2048'];
  const ecKey = ['-algorithm', 'EC', '-pkeyopt', 'ec_paramgen_curve:P-256'];
  issue('rsa', 'signer', rsaKey);
  issue('ec', 'signer', ecKey);
  issue('tsa', 'tsa', rsaKey);
  issue('responder', 'responder', rsaKey, '/CN=Responder');
  issue('stranger', 'responder', rsaKey, '/CN=Responder');
  const ownIssuer = ['-signkey', 'stranger.key', '-extfile', 'extensions', '-extensions', 'responder'];
  run('x509', '-req', '-in', 'stranger.csr', ...ownIssuer, '-days', '365', '-out', 'stranger.pem');
  issue('koblitz', 'signer', ['-algorithm', 'EC', '-pkeyopt', 'ec_paramgen_curve:secp256k1']);

  return {
    rsa: bundle('rsa'),
    ec: bundle('ec'),
    replyToTimestamp: (request) => {
      writeFileSync(join(dir, 'request.tsq'), new Uint8Array(request));
      const signer = ['-signer', 'tsa.pem', '-inkey', 'tsa.key', '-chain', 'ca.pem'];
      const config = ['-config', 'extensions', '-section', 'ts_config'];
      run('ts', '-reply', ...config, '-queryfile', 'request.tsq', ...signer, '-out', 'reply.tsr');

      return new Uint8Array(readFileSync(join(dir, 'reply.tsr')));
    },
    replyToOcsp: (request, { signer, revoked = false, about = 'rsa' }) => {
      const serial = run('x509', '-in', `${about}.pem`, '-noout', '-serial').toString().trim().replace('serial=', '');
      const status = revoked ? 'R\t491231235959Z\t261201120000Z' : 'V\t491231235959Z\t';
      writeFileSync(join(dir, 'index'), `${status}\t${serial}\tunknown\t/CN=${SIGNER_EMAIL}\n`);
      writeFileSync(join(dir, 'request.ocsp'), new Uint8Array(request));
      const signerFiles = ['-rsigner', `${signer}.pem`, '-rkey', `${signer}.key`];
      const files = ['-index', 'index', '-CA', 'ca.pem', '-reqin', 'request.ocsp', '-respout', 'reply.ocsp'];
      run('ocsp', ...files, ...signerFiles, '-ndays', '1');

      return new Uint8Array(readFileSync(join(dir, 'reply.ocsp')));
    },
    issueCertificate: (subject) => {
      issue('other', 'signer', ecKey, subject);
      run('x509', '-in', 'other.pem', '-outform', 'DER', '-out', 'other.der');

      return readFileSync(join(dir, 'other.der'));
    },
    exportBundle: (password, ...options) => {
      try {
        const files = ['-inkey', 'rsa.key', '-in', 'rsa.pem', '-out', 'variant.p12'];
        run('pkcs12', '-export', ...files, '-passout', `pass:${password}`, ...options);

        return readFileSync(join(dir, 'variant.p12'));
      } catch {
        return null;
      }
    },
    signDetached: (data, name, ...options) => {
      writeFileSync(join(dir, 'data'), data);
      const files = ['-in', 'data', '-signer', `${name}.pem`, '-inkey', `${name}.key`, '-out', 'data.der'];
      run('cms', '-sign', '-binary', '-outform', 'DER', ...files, ...options);

      return readFileSync(join(dir, 'data.der'));
    },
    remove: () => rmSync(dir, { recursive: true, force: true }),
  };
}

export async function createPdf(useObjectStreams = false): Promise<Buffer> {
  const document = await PDFDocument.create();
  document.addPage([300, 200]).drawText('Rental contract');
  const bytes = await document.save({ useObjectStreams });

  return Buffer.from(bytes);
}
