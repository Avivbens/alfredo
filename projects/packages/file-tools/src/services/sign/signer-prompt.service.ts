import { showDialog } from '@alfredo/dialog';
import { toDayText } from '../../common/day-text.util';
import { toItemsLabel } from '../../common/items-label.util';
import { DIALOG_TITLE } from '../../config/constants';
import type { CertificateOutcome, SigningIdentity } from '../../models/signature.model';
import { openCertificate } from '../certificate/certificate.service';
import { promptOpenPassword } from '../passwords/password-prompt.service';
import type { OpenIssue } from '../passwords/password-prompt.service';

const CANCEL = 'Cancel';
const SIGN = 'Sign';

type AskedCertificate = Exclude<CertificateOutcome, { kind: 'wrong-password' }> | { kind: 'cancelled' };

export async function askCertificate(file: Buffer, name: string, issue: OpenIssue | null): Promise<AskedCertificate> {
  const password = await promptOpenPassword(name, issue, 'sign');
  if (password === null) {
    return { kind: 'cancelled' };
  }

  const outcome = openCertificate(file, password);
  if (outcome.kind === 'wrong-password') {
    return askCertificate(file, name, 'wrong-password');
  }

  return outcome;
}

export async function confirmSigner({ info }: SigningIdentity, itemCount: number): Promise<boolean> {
  const items = toItemsLabel(itemCount);
  const validTo = toDayText(info.validTo);
  const message = `Sign ${items} as ${info.name}\n\nIssued by ${info.issuer}, valid until ${validTo}`;
  const reply = await showDialog({ title: DIALOG_TITLE, message, buttons: [CANCEL, SIGN], defaultButton: SIGN });

  return reply.button === SIGN;
}
