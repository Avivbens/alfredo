import { DockNotification } from '../../common/dock-notification.enum';
import { FINDER_BUNDLE_ID } from '../../config/constants';
import type { ReturnTarget } from '../../models/return-target.schema';
import type { ScreenState } from '../../models/screen-state.schema';
import type { ShowDesktopStep } from '../../models/show-desktop-step.model';
import { activateIfRunning } from '../app/app.service';
import { sendDockNotification } from '../dock/dock.service';
import { rememberReturnTarget, takeReturnTarget } from '../return-target/return-target.service';
import type { ReturnTargetCache } from '../return-target/return-target.service';
import { isFullScreenSpace, readScreenState } from '../screen/screen.service';
import { leaveFullScreenSpace } from '../space/space.service';

export async function showDesktop(cache: ReturnTargetCache): Promise<ShowDesktopStep['kind']> {
  const state = await readScreenState();
  const returnTarget = takeReturnTarget(cache);
  const step = chooseStep(state, returnTarget);

  await runStep(step, cache);

  return step.kind;
}

/** A press from full screen leaves Finder in front, so any other front app means you moved on and the target no longer applies */
function chooseStep(state: ScreenState, returnTarget: ReturnTarget | null): ShowDesktopStep {
  const fullScreen = isFullScreenSpace(state);
  if (fullScreen) {
    return { kind: 'leave-full-screen', frontAppId: state.frontAppId };
  }

  const finderInFront = state.frontAppId === FINDER_BUNDLE_ID;
  if (returnTarget !== null && finderInFront) {
    return { kind: 'return-to-app', appId: returnTarget.appId };
  }

  return { kind: 'toggle' };
}

async function runStep(step: ShowDesktopStep, cache: ReturnTargetCache): Promise<void> {
  switch (step.kind) {
    case 'leave-full-screen': {
      if (step.frontAppId !== null) {
        rememberReturnTarget(cache, step.frontAppId);
      }

      await leaveFullScreenSpace();
      await sendDockNotification(DockNotification.SHOW_DESKTOP);
      return;
    }
    case 'return-to-app': {
      await sendDockNotification(DockNotification.SHOW_DESKTOP);
      await activateIfRunning(step.appId);
      return;
    }
    case 'toggle': {
      await sendDockNotification(DockNotification.SHOW_DESKTOP);
      return;
    }
  }
}
