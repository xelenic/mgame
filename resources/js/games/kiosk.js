/* Shared by both kiosk games: the settings Laravel renders into the page, and saving a finished round. */

/**
 * @returns {{ settings: Record<string, any>, assetUrl: string, playsUrl: string }}
 */
export function readGameConfig(){
  return JSON.parse(document.getElementById('game-config').textContent);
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
