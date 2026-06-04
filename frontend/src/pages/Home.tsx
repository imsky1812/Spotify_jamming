import { useState } from 'react';
import type { SpotifyUser } from '../types';

interface HomeProps {
  user: SpotifyUser | null;
  onLogin: () => void;
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  isConnected: boolean;
}

export default function Home({ user, onLogin, onCreateRoom, onJoinRoom, isConnected }: HomeProps) {
  const [joinCode, setJoinCode] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async () => {
    setError('');
    setIsCreating(true);
    try {
      await onCreateRoom();
    } catch (err: any) {
      setError(err.message || 'Failed to create room');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setError('');
    setIsJoining(true);
    try {
      await onJoinRoom(joinCode.trim().toUpperCase());
    } catch (err: any) {
      setError(err.message || 'Failed to join room');
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-animated-gradient noise-overlay flex items-center justify-center p-4 relative">
      {/* Decorative orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div
          className="absolute w-[600px] h-[600px] rounded-full animate-float-slow"
          style={{
            top: '-10%',
            left: '10%',
            background: 'radial-gradient(circle, rgba(99,102,241,0.07) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute w-[500px] h-[500px] rounded-full animate-float-slow"
          style={{
            bottom: '-5%',
            right: '5%',
            background: 'radial-gradient(circle, rgba(139,92,246,0.06) 0%, transparent 70%)',
            animationDelay: '5s',
          }}
        />
        <div
          className="absolute w-[400px] h-[400px] rounded-full animate-float-slow"
          style={{
            top: '50%',
            left: '60%',
            background: 'radial-gradient(circle, rgba(34,211,238,0.04) 0%, transparent 70%)',
            animationDelay: '10s',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Hero Section */}
        <div className="text-center mb-12 animate-slide-in">
          {/* Animated icon */}
          <div className="relative inline-flex items-center justify-center mb-8">
            {/* Outer glow ring */}
            <div className="absolute w-28 h-28 rounded-3xl bg-gradient-to-br from-[var(--color-accent-indigo)] to-[var(--color-accent-violet)] opacity-20 blur-xl animate-float" />
            {/* Icon container */}
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-[#6366f1] via-[#8b5cf6] to-[#a855f7] flex items-center justify-center shadow-2xl shadow-[rgba(99,102,241,0.35)]">
              <svg className="w-9 h-9 text-white drop-shadow-lg" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
              </svg>
            </div>
          </div>

          <h1 className="text-5xl font-black gradient-text mb-3 tracking-tight leading-[1.1]">
            Jam Session
          </h1>
          <p className="text-[rgba(148,163,184,0.5)] text-sm font-medium tracking-wide">
            Listen to Spotify together, perfectly in sync
          </p>
        </div>

        {/* Content Cards */}
        {!user ? (
          /* Login Card */
          <div
            className="glass-card rounded-3xl p-8 glow-indigo animate-slide-in"
            style={{ animationDelay: '0.1s' }}
          >
            <div className="text-center">
              {/* Spotify logo area */}
              <div className="w-14 h-14 rounded-2xl bg-[#1DB954]/10 border border-[#1DB954]/15 flex items-center justify-center mx-auto mb-5">
                <svg className="w-7 h-7 text-[#1DB954]" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                </svg>
              </div>

              <h2 className="text-xl font-bold text-white mb-1.5">Connect to Spotify</h2>
              <p className="text-sm text-[rgba(148,163,184,0.4)] mb-7 leading-relaxed">
                Sign in with your Spotify Premium account<br />
                to start or join a jam session
              </p>

              <button
                onClick={onLogin}
                className="w-full py-3.5 px-6 rounded-2xl font-semibold text-white text-[0.95rem] flex items-center justify-center gap-3 transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_8px_30px_rgba(30,215,96,0.2)] active:scale-[0.99]"
                style={{
                  background: 'linear-gradient(135deg, #1DB954 0%, #1ed760 100%)',
                }}
                id="spotify-login-btn"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                </svg>
                Sign in with Spotify
              </button>

              <p className="text-[11px] text-[rgba(148,163,184,0.25)] mt-4">
                Requires Spotify Premium for playback
              </p>

              <div className="mt-6 pt-5 border-t border-white/5">
                <button
                  onClick={() => {
                    sessionStorage.clear();
                    localStorage.clear();
                    document.cookie.split(";").forEach((c) => {
                      document.cookie = c
                        .replace(/^ +/, "")
                        .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
                    });
                    if ('caches' in window) {
                      caches.keys().then((names) => {
                        for (const name of names) caches.delete(name);
                      });
                    }
                    window.location.reload();
                  }}
                  className="text-xs font-semibold text-white/40 hover:text-white/80 transition-colors cursor-pointer flex items-center justify-center gap-1.5 mx-auto py-1.5 px-3 rounded-lg border border-white/5 hover:border-white/10"
                  title="Clear all saved tokens, local state, cookies, and reload"
                >
                  🧹 Clear App Cache & Reset
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Authenticated: Room Actions */
          <div className="space-y-5 stagger-children">
            {/* User Profile Bar */}
            <div className="glass-card rounded-2xl p-4 flex items-center gap-3.5 animate-slide-in">
              {/* Avatar with gradient ring */}
              <div className="relative">
                <div className="absolute -inset-0.5 bg-gradient-to-br from-[var(--color-accent-indigo)] to-[var(--color-accent-violet)] rounded-full opacity-60" />
                <div className="relative w-11 h-11 rounded-full bg-[var(--color-surface-700)] flex items-center justify-center text-white font-bold text-lg">
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {user.displayName}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  {user.product === 'premium' ? (
                    <span className="badge badge-emerald">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent-emerald)]" />
                      Premium
                    </span>
                  ) : (
                    <span className="badge" style={{ background: 'rgba(251,191,36,0.1)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.15)' }}>
                      ⚠ Free
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3.5">
                {isConnected && (
                  <div className="flex items-center gap-1.5">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--color-accent-emerald)] opacity-40" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--color-accent-emerald)]" />
                    </span>
                    <span className="text-[11px] text-[var(--color-accent-emerald)] font-medium">Live</span>
                  </div>
                )}
                <button
                  onClick={() => {
                    sessionStorage.clear();
                    window.location.reload();
                  }}
                  className="text-xs font-semibold text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                  title="Sign Out"
                >
                  Sign Out
                </button>
              </div>
            </div>

            {/* Create Room Card */}
            <div className="glass-card rounded-3xl p-7 glow-indigo animate-slide-in">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--color-accent-indigo)]/15 to-[var(--color-accent-violet)]/15 border border-[var(--color-accent-violet)]/10 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-[var(--color-accent-violet)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white mb-0.5">Create a Room</h2>
                  <p className="text-sm text-[rgba(148,163,184,0.4)] leading-relaxed">
                    Start a jam & share the code with friends
                  </p>
                </div>
              </div>
              <button
                onClick={handleCreate}
                disabled={isCreating || !isConnected}
                className="btn-primary w-full"
                id="create-room-btn"
              >
                <span className="flex items-center justify-center gap-2">
                  {isCreating ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Creating...
                    </>
                  ) : (
                    '🎵  Create Jam Room'
                  )}
                </span>
              </button>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-4 px-2">
              <div className="flex-1 divider" />
              <span className="text-[11px] text-[rgba(148,163,184,0.25)] font-medium tracking-widest uppercase">or</span>
              <div className="flex-1 divider" />
            </div>

            {/* Join Room Card */}
            <div className="glass-card rounded-3xl p-7 glow-violet animate-slide-in">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--color-accent-cyan)]/15 to-[var(--color-accent-indigo)]/15 border border-[var(--color-accent-cyan)]/10 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-[var(--color-accent-cyan)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white mb-0.5">Join a Room</h2>
                  <p className="text-sm text-[rgba(148,163,184,0.4)] leading-relaxed">
                    Enter a 6-character code to jump in
                  </p>
                </div>
              </div>
              <form onSubmit={handleJoin} className="flex gap-3">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  className="input-glass flex-1 text-center font-mono text-lg tracking-[0.25em] uppercase"
                  maxLength={6}
                  id="join-code-input"
                />
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 6 || isJoining || !isConnected}
                  className="btn-primary px-7"
                  id="join-room-btn"
                >
                  <span>{isJoining ? '...' : 'Join'}</span>
                </button>
              </form>
            </div>

            {/* Error */}
            {error && (
              <div className="glass-card rounded-2xl p-4 border-red-500/20 animate-fade-in">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <p className="text-sm text-red-400">{error}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="text-center mt-10 animate-slide-in" style={{ animationDelay: '0.4s' }}>
          <p className="text-[rgba(148,163,184,0.15)] text-[11px] tracking-wide">
            Built with Spotify Web Playback SDK • Socket.io
          </p>
        </div>
      </div>
    </div>
  );
}
