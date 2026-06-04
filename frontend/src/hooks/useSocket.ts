import { useEffect, useRef, useState, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { connectSocket, disconnectSocket } from '../lib/socket';
import type {
  RoomState,
  SyncPlaybackEvent,
  UserJoinedEvent,
  UserLeftEvent,
  ChatMessage,
  Participant,
  QueuedTrack,
  SpotifyTrack,
} from '../types';

interface UseSocketOptions {
  onSyncPlayback?: (event: SyncPlaybackEvent) => void;
  onUserJoined?: (event: UserJoinedEvent) => void;
  onUserLeft?: (event: UserLeftEvent) => void;
  onNewMessage?: (message: ChatMessage) => void;
  onQueueUpdated?: (queue: QueuedTrack[]) => void;
  onError?: (message: string) => void;
}

interface UseSocketReturn {
  socket: Socket | null;
  isConnected: boolean;
  createRoom: (
    userId: string,
    displayName: string
  ) => Promise<{ success: boolean; roomCode?: string; room?: RoomState; error?: string }>;
  joinRoom: (
    roomCode: string,
    userId: string,
    displayName: string
  ) => Promise<{ success: boolean; roomCode?: string; room?: RoomState; error?: string }>;
  playTrack: (
    roomCode: string,
    trackUri: string,
    trackName: string,
    artistName: string,
    albumArt: string,
    positionMs?: number
  ) => void;
  pausePlayback: (roomCode: string) => void;
  resumePlayback: (roomCode: string) => void;
  seekPlayback: (roomCode: string, positionMs: number) => void;
  sendMessage: (roomCode: string, message: string) => void;
  addToQueue: (roomCode: string, track: SpotifyTrack) => void;
  removeFromQueue: (roomCode: string, trackId: string) => void;
}

export function useSocket(options: UseSocketOptions = {}): UseSocketReturn {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const socket = connectSocket();
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[Socket] Connected:', socket.id);
      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      console.log('[Socket] Disconnected');
      setIsConnected(false);
    });

    socket.on('sync_playback', (event: SyncPlaybackEvent) => {
      optionsRef.current.onSyncPlayback?.(event);
    });

    socket.on('user_joined', (event: UserJoinedEvent) => {
      optionsRef.current.onUserJoined?.(event);
    });

    socket.on('user_left', (event: UserLeftEvent) => {
      optionsRef.current.onUserLeft?.(event);
    });

    socket.on('new_message', (message: ChatMessage) => {
      optionsRef.current.onNewMessage?.(message);
    });

    socket.on('queue_updated', (queue: QueuedTrack[]) => {
      optionsRef.current.onQueueUpdated?.(queue);
    });

    socket.on('error_message', ({ message }: { message: string }) => {
      optionsRef.current.onError?.(message);
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('sync_playback');
      socket.off('user_joined');
      socket.off('user_left');
      socket.off('new_message');
      socket.off('queue_updated');
      socket.off('error_message');
      disconnectSocket();
    };
  }, []);

  const createRoom = useCallback(
    (userId: string, displayName: string) => {
      return new Promise<{
        success: boolean;
        roomCode?: string;
        room?: RoomState;
        error?: string;
      }>((resolve) => {
        if (!socketRef.current) {
          resolve({ success: false, error: 'Not connected' });
          return;
        }
        socketRef.current.emit(
          'create_room',
          { userId, displayName },
          (response: any) => {
            resolve(response);
          }
        );
      });
    },
    []
  );

  const joinRoom = useCallback(
    (roomCode: string, userId: string, displayName: string) => {
      return new Promise<{
        success: boolean;
        roomCode?: string;
        room?: RoomState;
        error?: string;
      }>((resolve) => {
        if (!socketRef.current) {
          resolve({ success: false, error: 'Not connected' });
          return;
        }
        socketRef.current.emit(
          'join_room',
          { roomCode, userId, displayName },
          (response: any) => {
            resolve(response);
          }
        );
      });
    },
    []
  );

  const playTrack = useCallback(
    (
      roomCode: string,
      trackUri: string,
      trackName: string,
      artistName: string,
      albumArt: string,
      positionMs = 0
    ) => {
      socketRef.current?.emit('play_track', {
        roomCode,
        trackUri,
        trackName,
        artistName,
        albumArt,
        position_ms: positionMs,
      });
    },
    []
  );

  const pausePlayback = useCallback((roomCode: string) => {
    socketRef.current?.emit('pause', { roomCode });
  }, []);

  const resumePlayback = useCallback((roomCode: string) => {
    socketRef.current?.emit('resume', { roomCode });
  }, []);

  const seekPlayback = useCallback((roomCode: string, positionMs: number) => {
    socketRef.current?.emit('seek', { roomCode, position_ms: positionMs });
  }, []);

  const sendMessage = useCallback((roomCode: string, message: string) => {
    socketRef.current?.emit('send_message', { roomCode, message });
  }, []);

  const addToQueue = useCallback((roomCode: string, track: SpotifyTrack) => {
    socketRef.current?.emit('add_to_queue', { roomCode, track });
  }, []);

  const removeFromQueue = useCallback((roomCode: string, trackId: string) => {
    socketRef.current?.emit('remove_from_queue', { roomCode, trackId });
  }, []);

  return {
    socket: socketRef.current,
    isConnected,
    createRoom,
    joinRoom,
    playTrack,
    pausePlayback,
    resumePlayback,
    seekPlayback,
    sendMessage,
    addToQueue,
    removeFromQueue,
  };
}
