import type { DockNotification } from '../common/dock-notification.enum';
import type { ReturnTarget } from './return-target.schema';

export type ShowDesktopInput = {
  returnAppId: ReturnTarget['appId'] | null;
  notification: DockNotification;
  finderAppId: string;
  desktopSpaceType: number;
  fullScreenSpaceType: number;
  pollAttempts: number;
  pollIntervalSeconds: number;
};
