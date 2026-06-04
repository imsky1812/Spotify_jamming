import { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useNavigate, useSearchParams } from 'react-router-dom';
import type { SpotifyUser, RoomState } from './types';
import { useSocket } from './hooks/useSocket';
import { refreshAccessToken } from './lib/spotify';
import Home from './pages/Home';
import Room from './pages/Room';
import Callback from './pages/Callback';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

export default function App() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [user, setUser] = useState<SpotifyUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [currentRoom, setCurrentRoom] = useState<RoomState | null>(null);

  // Socket connection
  const socketHook = useSocket();
  const { isConnected, createRoom, joinRoom } = socketHook;

  // Load user from sessionStorage on mount
  useEffect(() => {
    const token = sessionStorage.getItem('spotify_access_token');
    const userId = sessionStorage.getItem('spotify_user_id');
    const displayName = sessionStorage.getItem('spotify_display_name');
    const product = sessionStorage.getItem('spotify_product');
    const expiresAt = sessionStorage.getItem('spotify_expires_at');

    if (token && userId) {
      // Check if token is expired
      if (expiresAt && Date.now() > Number(expiresAt)) {
        const refreshToken = sessionStorage.getItem('spotify_refresh_token');
        if (refreshToken) {
          refreshAccessToken(refreshToken)
            .then((data) => {
              sessionStorage.setItem('spotify_access_token', data.access_token);
              sessionStorage.setItem(
                'spotify_expires_at',
                (Date.now() + data.expires_in * 1000).toString()
              );
              if (data.refresh_token) {
                sessionStorage.setItem('spotify_refresh_token', data.refresh_token);
              }
              setAccessToken(data.access_token);
              setUser({ userId, displayName: displayName || userId, product: product || 'free' });
            })
            .catch(() => {
              // Clear invalid session
              sessionStorage.clear();
            });
        }
      } else {
        setAccessToken(token);
        setUser({ userId, displayName: displayName || userId, product: product || 'free' });
      }
    }
  }, []);

  // Auto-refresh token before expiry
  useEffect(() => {
    if (!accessToken) return;

    const expiresAt = Number(sessionStorage.getItem('spotify_expires_at') || 0);
    const refreshIn = expiresAt - Date.now() - 60000; // Refresh 1 minute before expiry

    if (refreshIn <= 0) return;

    const timer = setTimeout(async () => {
      const refreshToken = sessionStorage.getItem('spotify_refresh_token');
      if (!refreshToken) return;

      try {
        const data = await refreshAccessToken(refreshToken);
        sessionStorage.setItem('spotify_access_token', data.access_token);
        sessionStorage.setItem(
          'spotify_expires_at',
          (Date.now() + data.expires_in * 1000).toString()
        );
        if (data.refresh_token) {
          sessionStorage.setItem('spotify_refresh_token', data.refresh_token);
        }
        setAccessToken(data.access_token);
      } catch (err) {
        console.error('Token refresh failed:', err);
      }
    }, refreshIn);

    return () => clearTimeout(timer);
  }, [accessToken]);

  // Auto-join room from URL param
  useEffect(() => {
    const roomCode = searchParams.get('roomCode');
    if (roomCode && user && isConnected && !currentRoom) {
      handleJoinRoom(roomCode);
    }
  }, [searchParams, user, isConnected]);

  // Login redirect
  const handleLogin = () => {
    window.location.href = `${BACKEND_URL}/auth/login`;
  };

  // Create room
  const handleCreateRoom = useCallback(async () => {
    if (!user) return;
    const result = await createRoom(user.userId, user.displayName);
    if (result.success && result.room) {
      setCurrentRoom(result.room);
    } else {
      throw new Error(result.error || 'Failed to create room');
    }
  }, [user, createRoom]);

  // Join room
  const handleJoinRoom = useCallback(
    async (code: string) => {
      if (!user) return;
      const result = await joinRoom(code, user.userId, user.displayName);
      if (result.success && result.room) {
        setCurrentRoom(result.room);
        // Clean up URL params
        if (searchParams.has('roomCode')) {
          navigate('/', { replace: true });
        }
      } else {
        throw new Error(result.error || 'Room not found');
      }
    },
    [user, joinRoom, searchParams, navigate]
  );

  return (
    <Routes>
      <Route path="/callback" element={<Callback />} />
      <Route
        path="/*"
        element={
          currentRoom && user && accessToken ? (
            <Room
              roomState={currentRoom}
              user={user}
              accessToken={accessToken}
              socket={socketHook}
            />
          ) : (
            <Home
              user={user}
              onLogin={handleLogin}
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              isConnected={isConnected}
            />
          )
        }
      />
    </Routes>
  );
}
