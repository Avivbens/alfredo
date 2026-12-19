import { toJxaScript } from '../../common/jxa-script.util';
import type { JxaValue } from '../../models/jxa.model';

declare const $: JxaValue;
declare const ObjC: JxaValue;

/** The Space shows full screen reliably: `AXFullScreen` reads false for some full-screen apps, such as VS Code */
function printScreenState(): string {
  ObjC.import('AppKit');
  ObjC.bindFunction('CGSMainConnectionID', ['int', []]);
  ObjC.bindFunction('CGSGetActiveSpace', ['unsigned long long', ['int']]);
  ObjC.bindFunction('CGSCopyManagedDisplaySpaces', ['id', ['int']]);

  const connection = $.CGSMainConnectionID();
  const activeSpaceId = Number($.CGSGetActiveSpace(connection));
  const displays: JxaValue[] = ObjC.deepUnwrap($.CGSCopyManagedDisplaySpaces(connection));
  const spaces: JxaValue[] = displays.flatMap((display) => display.Spaces);
  const activeSpace = spaces.find((space) => space.id64 === activeSpaceId);
  const frontAppId = $.NSWorkspace.sharedWorkspace.frontmostApplication.bundleIdentifier.js;

  return JSON.stringify({ frontAppId: frontAppId ?? null, spaceType: activeSpace?.type ?? null });
}

export const READ_SCREEN_STATE_SCRIPT = toJxaScript(printScreenState);
