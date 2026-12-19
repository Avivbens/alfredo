import { runAppleScript } from '@alfredo/run-applescript';
import { ACTIVATE_RUNNING_APP_SCRIPT } from './app.script';

export async function activateIfRunning(appId: string): Promise<void> {
  await runAppleScript(ACTIVATE_RUNNING_APP_SCRIPT, { language: 'JavaScript', args: [appId] });
}
