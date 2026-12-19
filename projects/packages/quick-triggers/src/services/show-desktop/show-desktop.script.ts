import { toJxaScript } from '../../common/jxa-script.util';
import type { JxaValue } from '../../models/jxa.model';
import type { ShowDesktopInput } from '../../models/show-desktop-input.model';
import type { ShowDesktopStep } from '../../models/show-desktop-step.schema';

declare const $: JxaValue;
declare const ObjC: JxaValue;
declare const Application: JxaValue;
declare function delay(seconds: number): void;

/** Each osascript run takes about 60 ms to start and AppKit about 20 ms, so one run does all the work and loads AppKit only for a step that needs the front app */
function runShowDesktop(argv: string[]): string {
  const input: ShowDesktopInput = JSON.parse(argv[0] ?? '');

  ObjC.bindFunction('CGSMainConnectionID', ['int', []]);
  ObjC.bindFunction('CGSGetActiveSpace', ['unsigned long long', ['int']]);
  ObjC.bindFunction('CGSSpaceGetType', ['int', ['int', 'unsigned long long']]);
  ObjC.bindFunction('CoreDockSendNotification', ['void', ['id', 'int']]);

  const connection = $.CGSMainConnectionID();

  /** The Space shows full screen reliably: `AXFullScreen` reads false for some full-screen apps, such as VS Code */
  function readSpaceType(): number {
    const spaceId = $.CGSGetActiveSpace(connection);

    return $.CGSSpaceGetType(connection, spaceId);
  }

  function readFrontAppId(): string | null {
    ObjC.import('AppKit');
    const frontAppId = $.NSWorkspace.sharedWorkspace.frontmostApplication.bundleIdentifier.js;

    return frontAppId ?? null;
  }

  /** macOS 27 kills the Mission Control binary when a script starts it, so the script calls the private Dock entry behind its gestures */
  function postShowDesktop(): void {
    $.CoreDockSendNotification($(input.notification), 0);
  }

  /** `open -b` would launch an app that quit, so the app is activated only while it runs */
  function activateIfRunning(appId: string): void {
    const app = Application(appId);
    if (!app.running()) {
      return;
    }

    app.activate();
  }

  /** Show Desktop sent while the Space switch still animates is lost */
  function waitForDesktopSpace(): void {
    for (let attempt = 1; attempt <= input.pollAttempts; attempt++) {
      const spaceType = readSpaceType();
      if (spaceType === input.desktopSpaceType) {
        return;
      }

      delay(input.pollIntervalSeconds);
    }

    throw new Error('macOS did not leave the full-screen Space');
  }

  /** Finder owns the desktop, which only desktop Spaces have, so bringing Finder to the front moves macOS off a full-screen Space */
  function leaveFullScreen(): ShowDesktopStep {
    const frontAppId = readFrontAppId();
    activateIfRunning(input.finderAppId);
    waitForDesktopSpace();
    postShowDesktop();

    return { kind: 'leave-full-screen', frontAppId };
  }

  function returnToApp(appId: string): ShowDesktopStep {
    postShowDesktop();
    activateIfRunning(appId);

    return { kind: 'return-to-app', appId };
  }

  function toggle(): ShowDesktopStep {
    postShowDesktop();

    return { kind: 'toggle' };
  }

  /** A press from full screen leaves Finder in front, so any other front app means you moved on and the stored app no longer applies */
  function runStep(): ShowDesktopStep {
    const spaceType = readSpaceType();
    if (spaceType === input.fullScreenSpaceType) {
      return leaveFullScreen();
    }

    const returnAppId = input.returnAppId;
    if (returnAppId === null) {
      return toggle();
    }

    const frontAppId = readFrontAppId();
    if (frontAppId !== input.finderAppId) {
      return toggle();
    }

    return returnToApp(returnAppId);
  }

  const step = runStep();

  return JSON.stringify(step);
}

export const SHOW_DESKTOP_SCRIPT = toJxaScript(runShowDesktop);
