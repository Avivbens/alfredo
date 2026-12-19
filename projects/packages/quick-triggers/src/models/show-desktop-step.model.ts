import type { ReturnTarget } from './return-target.schema';
import type { ScreenState } from './screen-state.schema';

export type ShowDesktopStep =
  | { kind: 'leave-full-screen'; frontAppId: ScreenState['frontAppId'] }
  | { kind: 'return-to-app'; appId: ReturnTarget['appId'] }
  | { kind: 'toggle' };
