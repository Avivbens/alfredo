import { toJxaScript } from '../../common/jxa-script.util';
import type { JxaValue } from '../../models/jxa.model';

declare const Application: JxaValue;

/** `open -b` would launch an app that quit, so the app is activated only while it runs */
function activateRunningApp(argv: string[]): void {
  const app = Application(argv[0]);
  if (!app.running()) {
    return;
  }

  app.activate();
}

export const ACTIVATE_RUNNING_APP_SCRIPT = toJxaScript(activateRunningApp);
