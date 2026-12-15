/* Shared by both kiosk games: the settings Laravel renders into the page, and saving a finished round. */

/**
 * @returns {{ settings: Record<string, any>, assetUrl: string, playsUrl: string }}
 */
export function readGameConfig(){
  return JSON.parse(document.getElementById('game-config').textContent);
}

/** Texts such as the win message are edited in the admin panel, so they go into the page as text, never as markup. */
export function escapeHtml(text){
  return String(text).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
}

/**
 * Reloads the page when an admin has saved new settings, but only while isIdle() says no guest is playing.
 * Checks every minute, and whenever the returned function is called (e.g. on the way back to the start screen).
 *
 * @returns {() => void} check now
 */
export function watchForNewSettings(config, isIdle, everyMs = 60000){
  const check = async () => {
    if (!isIdle()) return;
    try {
      const response = await fetch(config.settingsUrl, { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!response.ok) return;
      const { data } = await response.json();
      const changed = Object.keys({ ...data, ...config.settings }).some(key => data[key] !== config.settings[key]);
      if (changed && isIdle()) location.reload();
    } catch (e) {
      // offline: keep playing with the settings this page loaded with
    }
  };
  setInterval(check, everyMs);
  return check;
}

/**
 * Saves a finished round on the server and returns today's best across every kiosk.
 * Resolves to null when the server can't be reached in time, so the game can fall back to the
 * best kept on this kiosk and the guest never waits on the network.
 *
 * @returns {Promise<{ todayBest: number, isNewBest: boolean } | null>}
 */
export async function recordPlay(config, play, timeoutMs = 3000){
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(config.playsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(play),
      signal: abort.signal,
    });
    if (!response.ok) return null;
    const { meta } = await response.json();
    return { todayBest: meta.today_best, isNewBest: meta.is_new_best };
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
