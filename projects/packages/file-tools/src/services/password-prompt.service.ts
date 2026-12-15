import { copyToClipboard } from '@alfredo/clipboard';
import { showDialog } from '@alfredo/dialog';
import { toItemsLabel } from '../common/items-label.util';
import { generatePassword } from '../common/password-generator.util';
import { PASSWORD_ISSUE_TEXT, checkPassword } from '../common/password.util';
import type { PasswordIssue } from '../common/password.util';
import { DIALOG_TITLE } from '../config/constants';
import type { PasswordChoice } from '../models/password-choice.model';

const ENCRYPT = 'Encrypt';
const GENERATE = 'Generate';
const DECRYPT = 'Decrypt';
export type OpenIssue = 'wrong-password' | 'owner-needed';

const OPEN_ISSUE_TEXT: Record<OpenIssue, string> = {
  'wrong-password': 'Wrong password - try again',
  'owner-needed': 'This password opens the file - type the owner password to decrypt it',
};
const CANCELLED: PasswordChoice = { kind: 'cancelled' };

type FormatCheck = (password: string) => PasswordIssue | null;

function acceptAnyFormat(): null {
  return null;
}

async function askGenerated(): Promise<PasswordChoice> {
  const password = generatePassword();
  await copyToClipboard(password, { sensitive: true });

  const message = `Password copied to the clipboard:\n${password}\n\nShare it with whoever opens the file.`;
  const reply = await showDialog({
    title: DIALOG_TITLE,
    message,
    buttons: ['Cancel', ENCRYPT],
    defaultButton: ENCRYPT,
  });
  if (reply.button !== ENCRYPT) {
    return CANCELLED;
  }

  return { kind: 'generated', password };
}

async function askTyped(intro: string, issue: PasswordIssue | null, checkFormat: FormatCheck): Promise<PasswordChoice> {
  const issueLine = issue ? `\n${PASSWORD_ISSUE_TEXT[issue]}` : '';
  const message = `${intro}${issueLine}`;
  const first = await showDialog({
    title: DIALOG_TITLE,
    message,
    buttons: ['Cancel', GENERATE, ENCRYPT],
    defaultButton: ENCRYPT,
    answer: 'hidden',
  });
  if (first.button === GENERATE) {
    return askGenerated();
  }

  if (first.button !== ENCRYPT) {
    return CANCELLED;
  }

  const firstIssue = checkPassword(first.text) ?? checkFormat(first.text);
  if (firstIssue) {
    return askTyped(intro, firstIssue, checkFormat);
  }

  const second = await showDialog({
    title: DIALOG_TITLE,
    message: 'Type the password again',
    buttons: ['Cancel', ENCRYPT],
    defaultButton: ENCRYPT,
    answer: 'hidden',
  });
  if (second.button !== ENCRYPT) {
    return CANCELLED;
  }

  const matchIssue = checkPassword(first.text, second.text);
  if (matchIssue) {
    return askTyped(intro, matchIssue, checkFormat);
  }

  return { kind: 'typed', password: first.text };
}

/** `checkFormat` adds the limits of the target format to the checks that every password gets */
export async function promptPassword(
  itemCount: number,
  targetName: string,
  checkFormat: FormatCheck = acceptAnyFormat,
): Promise<PasswordChoice> {
  const items = toItemsLabel(itemCount);

  return askTyped(`Password for ${items} → ${targetName}`, null, checkFormat);
}

/** Resolves to null on Cancel */
export async function promptOpenPassword(fileName: string, issue: OpenIssue | null): Promise<string | null> {
  const issueLine = issue ? `\n${OPEN_ISSUE_TEXT[issue]}` : '';
  const message = `Password for ${fileName}${issueLine}`;
  const reply = await showDialog({
    title: DIALOG_TITLE,
    message,
    buttons: ['Cancel', DECRYPT],
    defaultButton: DECRYPT,
    answer: 'hidden',
  });
  if (reply.button !== DECRYPT) {
    return null;
  }

  return reply.text;
}
