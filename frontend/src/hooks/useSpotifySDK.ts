import { useEffect, useRef, useState, useCallback } from 'react';
import { transferPlayback } from '../lib/spotify';
import type {
  SpotifyPlayerInstance,
  SpotifyPlaybackState,
  SpotifySDKTrack,
  SpotifyError,
} from '../types';

interface UseSpotifySDKOptions {
  accessToken: string | null;
  playerName?: string;
}

interface UseSpotifySDKReturn {
  player: SpotifyPlayerInstance | null;
  deviceId: string | null;
  isReady: boolean;
  isActive: boolean;
  currentTrack: SpotifySDKTrack | null;
  isPaused: boolean;
  position: number;
  duration: number;
  error: string | null;
}

export function useSpotifySDK({
  accessToken,
  playerName = 'Spotify Jam Session',
}: UseSpotifySDKOptions): UseSpotifySDKReturn {
  const playerRef = useRef<SpotifyPlayerInstance | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<SpotifySDKTrack | null>(null);
  const [isPaused, setIsPaused] = useState(true);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const initializePlayer = useCallback(() => {
    if (!accessToken || !window.Spotify) return;

    // Clean up existing player
    if (playerRef.current) {
      playerRef.current.disconnect();
    }

    const player = new window.Spotify.Player({
      name: playerName,
      getOAuthToken: (cb: (token: string) => void) => {
        cb(accessToken);
      },
      volume: 0.5,
    });

    // Error handling
    player.addListener('initialization_error', ({ message }: SpotifyError) => {
      console.error('Spotify SDK Init Error:', message);
      setError(`Player initialization failed: ${message}`);
    });

    player.addListener('authentication_error', ({ message }: SpotifyError) => {
      console.error('Spotify Auth Error:', message);
      setError('Spotify authentication failed. Please re-login.');
    });

    player.addListener('account_error', ({ message }: SpotifyError) => {
      console.error('Spotify Account Error:', message);
      setError('Spotify Premium is required for playback.');
    });

    player.addListener('playback_error', ({ message }: SpotifyError) => {
      console.error('Spotify Playback Error:', message);
      setError(`Playback error: ${message}`);
    });

    // Ready
    player.addListener('ready', ({ device_id }: { device_id: string }) => {
      console.log('[Spotify SDK] Ready with Device ID:', device_id);
      setDeviceId(device_id);
      setIsReady(true);
      setError(null);

      // Wait 1 second before transferring playback to give Spotify time to register the device ID
      setTimeout(() => {
        if (accessToken) {
          transferPlayback(accessToken, device_id).catch(console.warn);
        }
      }, 1000);
    });

    // Not Ready
    player.addListener('not_ready', ({ device_id }: { device_id: string }) => {
      console.log('[Spotify SDK] Device not ready:', device_id);
      setIsReady(false);
    });

    // Playback state changed
    player.addListener('player_state_changed', (state: SpotifyPlaybackState | null) => {
      if (!state) {
        setIsActive(false);
        return;
      }

      setIsActive(true);
      setCurrentTrack(state.track_window.current_track);
      setIsPaused(state.paused);
      setPosition(state.position);
      setDuration(state.duration);
      setError(null); // Clear errors since state changed successfully
    });

    player.connect().then((success: boolean) => {
      if (success) {
        console.log('[Spotify SDK] Connected successfully');
      } else {
        setError('Failed to connect to Spotify');
      }
    });

    playerRef.current = player;
  }, [accessToken, playerName]);

  // Initialize when SDK is loaded and we have a token
  useEffect(() => {
    if (!accessToken) return;

    if (window.Spotify) {
      initializePlayer();
    } else {
      window.onSpotifyWebPlaybackSDKReady = initializePlayer;
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.disconnect();
        playerRef.current = null;
      }
    };
  }, [accessToken, initializePlayer]);

  // Track position updates
  useEffect(() => {
    if (!playerRef.current || !isActive) return;

    const interval = setInterval(async () => {
      const state = await playerRef.current?.getCurrentState();
      if (state) {
        setPosition(state.position);
        setDuration(state.duration);
        setIsPaused(state.paused);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [isActive]);

  return {
    player: playerRef.current,
    deviceId,
    isReady,
    isActive,
    currentTrack,
    isPaused,
    position,
    duration,
    error,
  };
}
