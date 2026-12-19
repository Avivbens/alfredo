import { toJxaScript } from '../../common/jxa-script.util';
import type { JxaValue } from '../../models/jxa.model';

declare const $: JxaValue;
declare const ObjC: JxaValue;

/**
 * `CoreDockSendNotification` is the private Dock entry behind the Mission Control gestures.
 * macOS 27 kills the Mission Control binary when a script starts it, so the script calls the Dock directly.
 */
function postDockNotification(argv: string[]): void {
  ObjC.import('Foundation');
  ObjC.bindFunction('CoreDockSendNotification', ['void', ['id', 'int']]);

  $.CoreDockSendNotification($(argv[0]), 0);
}

export const POST_DOCK_NOTIFICATION_SCRIPT = toJxaScript(postDockNotification);
