import { FastAlfred } from 'fast-alfred';
import { notify } from '../common/notify.util';
import { PROFILES_CACHE_KEY } from '../config/constants';

(() => {
  const alfredClient = new FastAlfred();

  alfredClient.cache.delete(PROFILES_CACHE_KEY);
  notify('Cache cleared ✅ The next search reads your Chrome profiles again');
})();
