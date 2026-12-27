import { copyToClipboard } from '@alfredo/clipboard';
import { showDialog } from '@alfredo/dialog';
import { toItemsLabel } from '../../common/items-label.util';
import { generatePassword } from '../../common/password-generator.util';
import { PASSWORD_ISSUE_TEXT, checkPassword } from '../../common/password.util';
import type { PasswordIssue } from '../../common/password.util';
import { DIALOG_TITLE } from '../../config/constants';
import type { PasswordChoice } from '../../models/password-choice.model';

const GENERATE = 'Generate';
export type OpenIssue = 'wrong-password' | 'owner-needed';
type NewPasswordPurpose = 'encrypt' | 'change';
export type OpenPurpose = 'decrypt' | 'change' | 'sign';

const CANCELLED: PasswordChoice = { kind: 'cancelled' };

type FormatCheck = (password: string) => PasswordIssue | null;

interface PromptWording {
  intro: string;
  button: string;
}

interface OpenWording extends PromptWording {
  ownerGoal: string;
}

interface NewPasswordRequest extends PromptWording {
  checkFormat: FormatCheck;
}

export interface PromptPasswordOptions {
  checkFormat?: FormatCheck;
  purpose?: NewPasswordPurpose;
}

const NEW_PASSWORD_WORDING: Record<NewPasswordPurpose, PromptWording> = {
  encrypt: { intro: 'Password for', button: 'Encrypt' },
  change: { intro: 'New password for', button: 'Change' },
};

const OPEN_WORDING: Record<OpenPurpose, OpenWording> = {
  decrypt: { intro: 'Password for', button: 'Decrypt', ownerGoal: 'decrypt it' },
  change: { intro: 'Current password for', button: 'Continue', ownerGoal: 'change its password' },
  sign: { intro: 'Password for the signing certificate', button: 'Continue', ownerGoal: 'sign with it' },
};

function acceptAnyFormat(): null {
  return null;
}

function toOpenIssueText(issue: OpenIssue, ownerGoal: string): string {
  switch (issue) {
    case 'wrong-password': {
      return 'Wrong password - try again';
    }
    case 'owner-needed': {
      return `This password opens the file - type the owner password to ${ownerGoal}`;
    }
  }
}

async function askGenerated(button: string): Promise<PasswordChoice> {
  const password = generatePassword();
  await copyToClipboard(password, { sensitive: true });

  const message = `Password copied to the clipboard:\n${password}\n\nShare it with whoever opens the file.`;
  const reply = await showDialog({
    title: DIALOG_TITLE,
    message,
    buttons: ['Cancel', button],
    defaultButton: button,
  });
  if (reply.button !== button) {
    return CANCELLED;
  }

  return { kind: 'generated', password };
}

async function askTyped(request: NewPasswordRequest, issue: PasswordIssue | null): Promise<PasswordChoice> {
  const { intro, button, checkFormat } = request;
  const issueLine = issue ? `\n${PASSWORD_ISSUE_TEXT[issue]}` : '';
  const message = `${intro}${issueLine}`;
  const first = await showDialog({
    title: DIALOG_TITLE,
    message,
    buttons: ['Cancel', GENERATE, button],
    defaultButton: button,
    answer: 'hidden',
  });
  if (first.button === GENERATE) {
    return askGenerated(button);
  }

  if (first.button !== button) {
    return CANCELLED;
  }

  const firstIssue = checkPassword(first.text) ?? checkFormat(first.text);
  if (firstIssue) {
    return askTyped(request, firstIssue);
  }

  const second = await showDialog({
    title: DIALOG_TITLE,
    message: 'Type the password again',
    buttons: ['Cancel', button],
    defaultButton: button,
    answer: 'hidden',
  });
  if (second.button !== button) {
    return CANCELLED;
  }

  const matchIssue = checkPassword(first.text, second.text);
  if (matchIssue) {
    return askTyped(request, matchIssue);
  }

  return { kind: 'typed', password: first.text };
}

/** `checkFormat` adds the limits of the target format to the checks that every password gets */
export async function promptPassword(
  itemCount: number,
  targetName: string,
  { checkFormat = acceptAnyFormat, purpose = 'encrypt' }: PromptPasswordOptions = {},
): Promise<PasswordChoice> {
  const items = toItemsLabel(itemCount);
  const { intro, button } = NEW_PASSWORD_WORDING[purpose];
  const request = { intro: `${intro} ${items} → ${targetName}`, button, checkFormat };

  return askTyped(request, null);
}

/** Resolves to null on Cancel */
export async function promptOpenPassword(
  fileName: string,
  issue: OpenIssue | null,
  purpose: OpenPurpose,
): Promise<string | null> {
  const { intro, button, ownerGoal } = OPEN_WORDING[purpose];
  const issueLine = issue ? `\n${toOpenIssueText(issue, ownerGoal)}` : '';
  const message = `${intro} ${fileName}${issueLine}`;
  const reply = await showDialog({
    title: DIALOG_TITLE,
    message,
    buttons: ['Cancel', button],
    defaultButton: button,
    answer: 'hidden',
  });
  if (reply.button !== button) {
    return null;
  }

  return reply.text;
}
