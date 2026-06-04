import type { SpotifySearchResult } from '../types';

/**
 * Search Spotify tracks by query.
 */
export async function searchTracks(
  query: string,
  accessToken: string,
  limit = 10
): Promise<SpotifySearchResult> {
  const params = new URLSearchParams({
    q: query,
    type: 'track',
    limit: limit.toString(),
    market: 'from_token',
  });

  const response = await fetch(`https://api.spotify.com/v1/search?${params}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Spotify search failed: ${response.status}`);
  }

  return response.json();
}

/**
 * Start playback on the user's active device.
 */
export async function startPlayback(
  accessToken: string,
  deviceId: string | null,
  trackUri: string,
  positionMs = 0,
  retryCount = 0
): Promise<void> {
  const url = deviceId 
    ? `https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`
    : `https://api.spotify.com/v1/me/player/play`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      uris: [trackUri],
      position_ms: positionMs,
    }),
  });

  // 204 = success, 202 = accepted (device switching)
  if (!response.ok && response.status !== 204 && response.status !== 202) {
    // If device not found (404) and we provided a deviceId, retry without deviceId (plays on currently active device)
    if (response.status === 404 && deviceId && retryCount === 0) {
      console.warn(`[Spotify API] Device not found. Trying to play on currently active device instead...`);
      return startPlayback(accessToken, null, trackUri, positionMs, 1);
    }

    // If still 404 and we haven't exceeded retry limit, try transferring to the deviceId
    if (response.status === 404 && deviceId && retryCount === 1) {
      console.warn(`[Spotify API] Still not found. Transferring playback and retrying...`);
      await transferPlayback(accessToken, deviceId);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return startPlayback(accessToken, deviceId, trackUri, positionMs, 2);
    }

    const text = await response.text();
    
    // Provide a more helpful error for Device Not Found
    if (response.status === 404) {
      throw new Error(`No active Spotify device found. Please open your Spotify app and play any song to wake it up, then try again.`);
    }

    throw new Error(`Playback start failed (${response.status}): ${text}`);
  }
}

/**
 * Pause playback.
 */
export async function pausePlayback(
  accessToken: string,
  deviceId: string | null,
  retryCount = 0
): Promise<void> {
  const url = deviceId
    ? `https://api.spotify.com/v1/me/player/pause?device_id=${deviceId}`
    : `https://api.spotify.com/v1/me/player/pause`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok && response.status !== 204) {
    if (response.status === 404 && deviceId && retryCount === 0) {
      console.warn(`[Spotify API] Pause: Device not found. Trying active device...`);
      return pausePlayback(accessToken, null, 1);
    }
    // Ignore 403 — often means already paused
    if (response.status !== 403) {
      throw new Error(`Pause failed: ${response.status}`);
    }
  }
}

/**
 * Resume playback.
 */
export async function resumePlayback(
  accessToken: string,
  deviceId: string | null,
  retryCount = 0
): Promise<void> {
  const url = deviceId
    ? `https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`
    : `https://api.spotify.com/v1/me/player/play`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok && response.status !== 204 && response.status !== 202) {
    if (response.status === 404 && deviceId && retryCount === 0) {
      console.warn(`[Spotify API] Resume: Device not found. Trying active device...`);
      return resumePlayback(accessToken, null, 1);
    }
    throw new Error(`Resume failed: ${response.status}`);
  }
}

/**
 * Seek to a position in the current track.
 */
export async function seekPlayback(
  accessToken: string,
  deviceId: string | null,
  positionMs: number,
  retryCount = 0
): Promise<void> {
  const params = new URLSearchParams({
    position_ms: Math.round(positionMs).toString(),
  });
  if (deviceId) {
    params.append('device_id', deviceId);
  }

  const response = await fetch(
    `https://api.spotify.com/v1/me/player/seek?${params}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok && response.status !== 204) {
    if (response.status === 404 && deviceId && retryCount === 0) {
      console.warn(`[Spotify API] Seek: Device not found. Trying active device...`);
      return seekPlayback(accessToken, null, positionMs, 1);
    }
    throw new Error(`Seek failed: ${response.status}`);
  }
}

/**
 * Refresh the Spotify access token.
 */
export async function refreshAccessToken(refreshToken: string): Promise<{
  access_token: string;
  expires_in: number;
  refresh_token: string;
}> {
  const response = await fetch('/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });

  if (!response.ok) {
    throw new Error('Token refresh failed');
  }

  return response.json();
}

/**
 * Transfer playback to a specific device.
 */
export async function transferPlayback(
  accessToken: string,
  deviceId: string
): Promise<void> {
  const response = await fetch('https://api.spotify.com/v1/me/player', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      device_ids: [deviceId],
      play: false,
    }),
  });

  if (!response.ok && response.status !== 204) {
    const text = await response.text();
    console.warn(`Transfer playback failed (${response.status}): ${text}`);
  }
}
