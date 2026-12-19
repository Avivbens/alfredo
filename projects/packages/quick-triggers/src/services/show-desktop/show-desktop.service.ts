import { millisecondsInSecond } from 'date-fns/constants';
import { runAppleScript } from '@alfredo/run-applescript';
import { DockNotification } from '../../common/dock-notification.enum';
import {
  DESKTOP_SPACE_TYPE,
  FINDER_BUNDLE_ID,
  FULL_SCREEN_SPACE_TYPE,
  SPACE_POLL_ATTEMPTS,
  SPACE_POLL_INTERVAL_MS,
} from '../../config/constants';
import type { ReturnTarget } from '../../models/return-target.schema';
import type { ShowDesktopInput } from '../../models/show-desktop-input.model';
import { showDesktopStepSchema } from '../../models/show-desktop-step.schema';
import type { ShowDesktopStep } from '../../models/show-desktop-step.schema';
import { rememberReturnTarget, takeReturnTarget } from '../return-target/return-target.service';
import type { ReturnTargetCache } from '../return-target/return-target.service';
import { SHOW_DESKTOP_SCRIPT } from './show-desktop.script';

export async function showDesktop(cache: ReturnTargetCache): Promise<ShowDesktopStep['kind']> {
  const returnTarget = takeReturnTarget(cache);
  const step = await runShowDesktopScript(returnTarget);

  if (step.kind === 'leave-full-screen' && step.frontAppId !== null) {
    rememberReturnTarget(cache, step.frontAppId);
  }

  return step.kind;
}

async function runShowDesktopScript(returnTarget: ReturnTarget | null): Promise<ShowDesktopStep> {
  const input: ShowDesktopInput = {
    returnAppId: returnTarget?.appId ?? null,
    notification: DockNotification.SHOW_DESKTOP,
    finderAppId: FINDER_BUNDLE_ID,
    desktopSpaceType: DESKTOP_SPACE_TYPE,
    fullScreenSpaceType: FULL_SCREEN_SPACE_TYPE,
    pollAttempts: SPACE_POLL_ATTEMPTS,
    pollIntervalSeconds: SPACE_POLL_INTERVAL_MS / millisecondsInSecond,
  };
  const inputJson = JSON.stringify(input);

  const raw = await runAppleScript(SHOW_DESKTOP_SCRIPT, { language: 'JavaScript', args: [inputJson] });

  return showDesktopStepSchema.parse(JSON.parse(raw));
}
