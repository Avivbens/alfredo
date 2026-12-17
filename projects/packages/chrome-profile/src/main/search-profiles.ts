import { FastAlfred } from 'fast-alfred';
import { registerUpdater } from '@alfredo/updater';
import { settingsSchema } from '../models/settings.model';
import { toIssueItem } from '../services/issue-item.service';
import { toProfileItem } from '../services/profile-item.service';
import { findProfiles } from '../services/profile-loader.service';

(async () => {
  const alfredClient = new FastAlfred();
  alfredClient.updates(registerUpdater('chrome-profile'));

  const settings = alfredClient.env.parse(settingsSchema);

  try {
    /** Without a space after the keyword, `cp work` reaches the script as ` work`. */
    const term = alfredClient.input.trim();
    const { profiles, issues } = await findProfiles(alfredClient.cache, term, settings);
    const profileItems = profiles.map(toProfileItem);
    const issueItems = issues.map((issue) => toIssueItem(issue, alfredClient.icons));

    alfredClient.output({ items: [...profileItems, ...issueItems] });
  } catch (error) {
    alfredClient.error(error);
  }
})();
