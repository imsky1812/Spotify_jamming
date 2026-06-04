/* ===== Spotify Types ===== */

export interface SpotifyToken {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at: number; // calculated timestamp
}

export interface SpotifyUser {
  userId: string;
  displayName: string;
  product: string; // 'premium' | 'free' | 'open'
}

export interface SpotifyTrack {
  uri: string;
  name: string;
  artists: { name: string }[];
  album: {
    name: string;
    images: { url: string; width: number; height: number }[];
  };
  duration_ms: number;
}

export interface SpotifySearchResult {
  tracks: {
    items: SpotifyTrack[];
    total: number;
  };
}

export interface QueuedTrack extends SpotifyTrack {
  id: string; // unique ID for queue items
  addedBy: {
    userId: string;
    displayName: string;
  };
  addedAt: number;
}

/* ===== Room Types ===== */

export interface Participant {
  userId: string;
  displayName: string;
  isHost: boolean;
  joinedAt: number;
}

export interface PlaybackState {
  trackUri: string | null;
  trackName: string | null;
  artistName: string | null;
  albumArt: string | null;
  position_ms: number;
  is_playing: boolean;
  lastUpdated: number;
}

export interface ChatMessage {
  id: string;
  userId: string;
  displayName: string;
  message: string;
  timestamp: number;
}

export interface RoomState {
  code: string;
  hostUserId: string;
  participants: Participant[];
  playback: PlaybackState;
  queue: QueuedTrack[];
  chatHistory: ChatMessage[];
  createdAt: number;
}

/* ===== Socket Event Types ===== */

export interface SyncPlaybackEvent {
  trackUri: string | null;
  trackName: string | null;
  artistName: string | null;
  albumArt: string | null;
  position_ms: number;
  is_playing: boolean;
  serverTimestamp: number;
}

export interface UserJoinedEvent {
  userId: string;
  displayName: string;
  participants: Participant[];
}

export interface UserLeftEvent {
  userId: string;
  displayName: string;
  participants: Participant[];
  newHostUserId?: string;
}

/* ===== Spotify Web Playback SDK types ===== */

interface SpotifyPlayerConstructorOptions {
  name: string;
  getOAuthToken: (cb: (token: string) => void) => void;
  volume?: number;
}

interface SpotifyPlayerInstance {
  connect(): Promise<boolean>;
  disconnect(): void;
  addListener(event: string, callback: (...args: any[]) => void): boolean;
  removeListener(event: string, callback?: (...args: any[]) => void): boolean;
  getCurrentState(): Promise<SpotifyPlaybackState | null>;
  setName(name: string): Promise<void>;
  getVolume(): Promise<number>;
  setVolume(volume: number): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  togglePlay(): Promise<void>;
  seek(position_ms: number): Promise<void>;
  previousTrack(): Promise<void>;
  nextTrack(): Promise<void>;
  activateElement(): Promise<void>;
}

interface SpotifyPlayerConstructor {
  new (options: SpotifyPlayerConstructorOptions): SpotifyPlayerInstance;
}

export interface SpotifyPlaybackState {
  context: { uri: string; metadata: any };
  disallows: { [key: string]: boolean };
  duration: number;
  paused: boolean;
  position: number;
  repeat_mode: number;
  shuffle: boolean;
  track_window: {
    current_track: SpotifySDKTrack;
    previous_tracks: SpotifySDKTrack[];
    next_tracks: SpotifySDKTrack[];
  };
}

export interface SpotifySDKTrack {
  uri: string;
  id: string;
  type: string;
  media_type: string;
  name: string;
  is_playable: boolean;
  album: {
    uri: string;
    name: string;
    images: { url: string; width: number; height: number }[];
  };
  artists: { uri: string; name: string }[];
}

export interface SpotifyError {
  message: string;
}

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady: () => void;
    Spotify: {
      Player: SpotifyPlayerConstructor;
    };
  }
}

export type { SpotifyPlayerInstance };
