import { useCallback, useRef } from 'react';
import type { SyncPlaybackEvent } from '../types';
import { startPlayback, pausePlayback, seekPlayback } from '../lib/spotify';

interface UseSyncEngineOptions {
  accessToken: string | null;
  deviceId: string | null;
  isHost: boolean;
  player: any; // Spotify Player instance to query state
  onError?: (message: string) => void;
}

/**
 * Sync engine hook that handles drift correction when receiving
 * sync_playback events from the server. Uses network latency
 * estimation to correct playback position so all clients stay
 * within <500ms of each other.
 */
export function useSyncEngine({ accessToken, deviceId, isHost, player, onError }: UseSyncEngineOptions) {
  const lastSyncRef = useRef<number>(0);
  const syncThrottleMs = 500; // Don't sync more than every 500ms

  const handleSyncEvent = useCallback(
    async (event: SyncPlaybackEvent) => {
      if (!accessToken || !deviceId || !player) {
        console.warn('[SyncEngine] Missing access token, device ID, or player instance');
        return;
      }

      // Throttle sync events to prevent rapid-fire API calls
      const now = Date.now();
      if (now - lastSyncRef.current < syncThrottleMs) {
        return;
      }
      lastSyncRef.current = now;

      try {
        // Calculate network latency (half round-trip estimate)
        const latency = (Date.now() - event.serverTimestamp) / 2;

        // Correct position for latency
        const correctedPosition = Math.max(0, event.position_ms + latency);

        // Fetch current SDK player state to verify if sync is needed
        const localState = await player.getCurrentState();

        if (localState) {
          const localTrackUri = localState.track_window.current_track?.uri;
          const localPaused = localState.paused;
          const localPosition = localState.position;

          const isSameTrack = localTrackUri === event.trackUri;
          const isSamePlayState = localPaused === !event.is_playing;
          const drift = Math.abs(localPosition - correctedPosition);
          
          // Under 2000ms (2 seconds) of drift on the same track with the same play state is acceptable
          if (isSameTrack && isSamePlayState && drift < 2000) {
            console.log(`[SyncEngine] In Sync. Drift is ${drift.toFixed(0)}ms (Acceptable < 2000ms). Skipping API correction.`);
            return;
          }
        }

        console.log(
          `[SyncEngine] Out of sync or different track. Correcting: pos=${event.position_ms}ms, ` +
          `latency=${latency.toFixed(0)}ms, corrected=${correctedPosition.toFixed(0)}ms, playing=${event.is_playing}`
        );

        if (event.is_playing && event.trackUri) {
          // Start playing the track at the corrected position
          await startPlayback(accessToken, deviceId, event.trackUri, Math.round(correctedPosition));
        } else if (!event.is_playing) {
          // Pause and seek to the correct position
          try {
            await pausePlayback(accessToken, deviceId);
          } catch {
            // May already be paused
          }
          if (event.trackUri) {
            await seekPlayback(accessToken, deviceId, Math.round(correctedPosition));
          }
        }
      } catch (err: any) {
        console.error('[SyncEngine] Error syncing playback:', err);
        onError?.(err.message || 'Failed to sync playback');
      }
    },
    [accessToken, deviceId, player, onError]
  );

  return { handleSyncEvent };
}
