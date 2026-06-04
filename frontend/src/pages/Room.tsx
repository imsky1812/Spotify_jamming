import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import type {
  RoomState,
  SyncPlaybackEvent,
  ChatMessage,
  Participant,
  PlaybackState,
  SpotifyTrack,
  SpotifyUser,
  QueuedTrack,
} from '../types';
import { useSpotifySDK } from '../hooks/useSpotifySDK';
import { useSyncEngine } from '../hooks/useSyncEngine';
import Player from '../components/Player';
import TrackSearch from '../components/TrackSearch';
import ParticipantList from '../components/ParticipantList';
import Chat from '../components/Chat';
import QueuePanel from '../components/QueuePanel';
import { startPlayback } from '../lib/spotify';

interface RoomProps {
  roomState: RoomState;
  user: SpotifyUser;
  accessToken: string;
  socket: ReturnType<typeof import('../hooks/useSocket').useSocket>;
}

export default function Room({ roomState, user, accessToken, socket }: RoomProps) {
  const navigate = useNavigate();
  const [participants, setParticipants] = useState<Participant[]>(roomState.participants);
  const [playback, setPlayback] = useState<PlaybackState>(roomState.playback);
  const [messages, setMessages] = useState<ChatMessage[]>(roomState.chatHistory || []);
  const [showShareToast, setShowShareToast] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [showLyrics, setShowLyrics] = useState(false);
  const [activePanel, setActivePanel] = useState<'none' | 'listeners' | 'chat' | 'queue'>('none');
  const [queue, setQueue] = useState<QueuedTrack[]>(roomState.queue || []);

  const isHost = roomState.hostUserId === user.userId;

  // Initialize Spotify Web Playback SDK
  const {
    player: spotifyPlayer,
    deviceId,
    isReady: sdkReady,
    error: sdkError,
    isPaused: localPaused,
    position: localPosition,
    duration: localDuration,
  } = useSpotifySDK({ accessToken });

  // Sync engine for drift correction
  const { handleSyncEvent } = useSyncEngine({
    accessToken,
    deviceId,
    isHost,
    player: spotifyPlayer,
    onError: (msg) => setPlaybackError(msg),
  });

  // Handle sync playback events
  const onSyncPlayback = useCallback(
    (event: SyncPlaybackEvent) => {
      setPlayback((prev) => ({
        ...prev,
        trackUri: event.trackUri,
        trackName: event.trackName,
        artistName: event.artistName,
        albumArt: event.albumArt,
        position_ms: event.position_ms,
        is_playing: event.is_playing,
        lastUpdated: Date.now(),
      }));

      // Apply sync correction
      handleSyncEvent(event);
    },
    [handleSyncEvent]
  );

  // Register socket callbacks
  useEffect(() => {
    const s = socket.socket;
    if (s) {
      const syncHandler = (event: SyncPlaybackEvent) => {
        onSyncPlayback(event);
      };

      const joinHandler = ({ participants: newParticipants }: { participants: Participant[] }) => {
        setParticipants(newParticipants);
      };

      const leftHandler = ({
        participants: newParticipants,
        newHostUserId,
      }: {
        participants: Participant[];
        newHostUserId?: string;
      }) => {
        setParticipants(newParticipants);
      };

      const messageHandler = (msg: ChatMessage) => {
        setMessages((prev) => [...prev, msg]);
      };

      const queueHandler = (updatedQueue: QueuedTrack[]) => {
        setQueue(updatedQueue);
      };

      s.on('sync_playback', syncHandler);
      s.on('user_joined', joinHandler);
      s.on('user_left', leftHandler);
      s.on('new_message', messageHandler);
      s.on('queue_updated', queueHandler);

      return () => {
        s.off('sync_playback', syncHandler);
        s.off('user_joined', joinHandler);
        s.off('user_left', leftHandler);
        s.off('new_message', messageHandler);
        s.off('queue_updated', queueHandler);
      };
    }
  }, [socket.socket, onSyncPlayback]);

  // Play a track immediately (overrides queue)
  const handlePlayTrack = async (track: SpotifyTrack) => {

    // Force activate the Spotify Web Playback SDK element to satisfy browser interaction requirements
    if (spotifyPlayer && typeof spotifyPlayer.activateElement === 'function') {
      spotifyPlayer.activateElement().catch(console.warn);
    }

    const albumArt = track.album.images[0]?.url || '';
    const artistName = track.artists.map((a) => a.name).join(', ');

    // Start playing locally first to satisfy browser user-gesture requirements
    if (deviceId) {
      try {
        setPlaybackError(null);
        await startPlayback(accessToken, deviceId, track.uri, 0);
      } catch (err: any) {
        console.error('[Room] Failed to start playback locally:', err);
        setPlaybackError(err.message || 'Failed to start playback locally');
        
        // Auto-clear stale sessionStorage on auth / permission errors (401 or 403)
        if (err.message?.includes('401') || err.message?.includes('403')) {
          console.warn('[Room] Auth/Scope error detected. Clearing cached session...');
          sessionStorage.clear();
          setTimeout(() => {
            navigate('/', { replace: true });
            window.location.reload();
          }, 2500);
        }
      }
    }

    socket.playTrack(
      roomState.code,
      track.uri,
      track.name,
      artistName,
      albumArt,
      0
    );
  };

  // Add a track to the queue
  const handleQueueTrack = (track: SpotifyTrack) => {
    socket.addToQueue(roomState.code, track);
  };

  // Pause
  const handlePause = () => {
    socket.pausePlayback(roomState.code);
  };

  // Resume
  const handleResume = () => {
    socket.resumePlayback(roomState.code);
  };

  // Seek
  const handleSeek = (positionMs: number) => {
    socket.seekPlayback(roomState.code, positionMs);
  };

  // Next Track (skip to next in queue)
  const handleNext = () => {
    if (queue.length > 0) {
      const nextTrack = queue[0];
      socket.removeFromQueue(roomState.code, nextTrack.id);
      handlePlayTrack(nextTrack);
    }
  };

  // Prev Track (just restart current for now)
  const handlePrev = () => {
    socket.seekPlayback(roomState.code, 0);
  };

  // Auto-play next song when current song naturally ends
  useEffect(() => {
    // Only let the host process auto-play to avoid multiple clients popping the queue
    if (!isHost) return;

    if (
      playback.is_playing &&
      localDuration > 0 &&
      localPosition >= localDuration - 1000 // Within 1s of the end
    ) {
      if (queue.length > 0) {
        handleNext();
      }
    }
  }, [localPosition, localDuration, playback.is_playing, isHost, queue]);

  // Send chat message
  const handleSendMessage = (message: string) => {
    socket.sendMessage(roomState.code, message);
  };

  // Copy room code to clipboard
  const handleShareRoom = () => {
    const shareUrl = `${window.location.origin}/?roomCode=${roomState.code}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setShowShareToast(true);
      setTimeout(() => setShowShareToast(false), 2000);
    });
  };

  // Leave room
  const handleLeaveRoom = () => {
    navigate('/');
    window.location.reload();
  };

  const albumArt = playback.albumArt;
  const trackName = playback.trackName;
  const artistName = playback.artistName;
  const hasTrack = !!playback.trackUri;

  return (
    <div className="h-screen flex flex-col bg-black overflow-hidden relative font-sans">
      {/* Ambient background blur (full screen immersive) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        {albumArt ? (
          <>
            <div
              className="absolute inset-0 scale-125 transition-all duration-[2000ms] ease-out opacity-40 blur-[80px]"
              style={{
                backgroundImage: `url(${albumArt})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
            {/* Deep darkening gradient to make text readable */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/60 to-black/90" />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 to-black" />
        )}
      </div>

      {/* Header */}
      <header className="relative z-20 flex-shrink-0">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
          {/* Left Logo & Share Button */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform">
                <svg className="w-6 h-6 text-black" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
                </svg>
              </div>
              <span className="text-xl font-bold text-white tracking-tight">Jam Session</span>
            </div>

            <button
              onClick={handleShareRoom}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer backdrop-blur-md"
              id="room-code-btn"
            >
              <span className="font-bold tracking-wider">{roomState.code}</span>
              <svg className="w-4 h-4 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
              </svg>
            </button>
          </div>

          {/* Right User & Connection Status */}
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/20 backdrop-blur-md">
              {sdkReady ? (
                <span className="flex items-center gap-2 text-xs text-green-400 font-medium">
                  <span className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_#22c55e]" />
                  SDK Ready
                </span>
              ) : (
                <span className="flex items-center gap-2 text-xs text-yellow-400 font-medium">
                  <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                  {sdkError || 'Connecting...'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-black/20 backdrop-blur-md">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold shadow-sm">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm text-white font-medium max-w-[120px] truncate">
                {user.displayName}
              </span>
              {isHost && (
                <span className="text-[10px] font-bold text-black bg-white px-2 py-0.5 rounded-full ml-1">
                  HOST
                </span>
              )}
            </div>

            <button
              onClick={handleLeaveRoom}
              className="p-2 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Leave Room"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <div className="flex-1 flex overflow-hidden relative z-10 mb-[100px] max-w-[1600px] w-full mx-auto">
        <main className="flex-1 flex flex-col lg:flex-row px-6 pb-6 gap-8 overflow-hidden h-full">
          
          {/* Left Panel: Immersive visualizer */}
          <div className="flex-1 flex flex-col justify-center h-full relative group">
            
            {/* Search Bar - Absolute positioned at the top of this column so it doesn't push the artwork down */}
            <div className="absolute top-0 left-0 right-0 z-30 transition-opacity duration-300 opacity-0 group-hover:opacity-100 hover:opacity-100">
              <TrackSearch
                accessToken={accessToken}
                onPlayTrack={handlePlayTrack}
                onQueueTrack={handleQueueTrack}
              />
            </div>

            {/* Immersive View */}
            {hasTrack ? (
              <div className={`flex ${showLyrics ? 'flex-row items-center gap-10 lg:gap-20 w-full max-w-6xl pl-0 lg:pl-10' : 'flex-col items-center max-w-[700px] text-center'} justify-center animate-slide-in relative z-10 mx-auto mt-8 transition-all duration-500`}>
                
                {/* Cover Art & Metadata Container */}
                <div className={`flex flex-col ${showLyrics ? 'items-start w-1/3 min-w-[250px]' : 'items-center w-full'} transition-all duration-500`}>
                  {/* Large Cover Art */}
                  <div className={`relative z-10 w-full aspect-square rounded-[8px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-all duration-500 hover:scale-[1.02] ${showLyrics ? 'max-w-[350px] mb-6' : 'max-w-[500px] mb-10 mx-auto'}`}>
                    <img
                      src={albumArt || undefined}
                      alt={trackName || undefined}
                      className="w-full h-full object-cover"
                    />
                    {!localPaused && (
                      <div className="absolute top-4 right-4 bg-black/40 backdrop-blur-md rounded-full px-3 py-1.5 flex items-end gap-[3px] h-8">
                        <span className="w-1 bg-green-500 rounded-full" style={{ height: '8px', animation: 'bounce 1.2s infinite ease-in-out' }} />
                        <span className="w-1 bg-green-500 rounded-full" style={{ height: '16px', animation: 'bounce 1s infinite ease-in-out 0.2s' }} />
                        <span className="w-1 bg-green-500 rounded-full" style={{ height: '12px', animation: 'bounce 1.4s infinite ease-in-out 0.4s' }} />
                        <span className="w-1 bg-green-500 rounded-full" style={{ height: '20px', animation: 'bounce 0.9s infinite ease-in-out 0.6s' }} />
                      </div>
                    )}
                  </div>

                  {/* Metadata */}
                  <div className={`w-full ${showLyrics ? 'text-left' : 'text-center'} mx-auto max-w-[500px]`}>
                    <h2 className={`${showLyrics ? 'text-3xl' : 'text-4xl sm:text-5xl lg:text-6xl'} font-black text-white mb-3 truncate drop-shadow-lg tracking-tight transition-all duration-500`}>
                      {trackName}
                    </h2>
                    <p className={`${showLyrics ? 'text-xl' : 'text-xl sm:text-2xl'} text-white/70 font-semibold truncate drop-shadow-md transition-all duration-500`}>
                      {artistName}
                    </p>
                  </div>
                </div>

                {/* Lyrics Container (Mockup) */}
                {showLyrics && (
                  <div className="flex-1 h-full max-h-[60vh] overflow-y-auto custom-scrollbar pr-4 animate-fade-in text-white/90 pb-20">
                    <div className="space-y-8 text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight">
                       <p className="opacity-100 text-white drop-shadow-md filter blur-[0.5px]">These are placeholder lyrics...</p>
                       <p className="opacity-40 hover:opacity-100 transition-opacity duration-300">Spotify's API doesn't provide lyrics directly.</p>
                       <p className="opacity-40 hover:opacity-100 transition-opacity duration-300">But we can pretend they are here!</p>
                       <p className="opacity-40 hover:opacity-100 transition-opacity duration-300">Sing along to the beautiful UI...</p>
                       <p className="opacity-40 hover:opacity-100 transition-opacity duration-300">Jamming out with everyone in the room.</p>
                       <p className="opacity-40 hover:opacity-100 transition-opacity duration-300">Isn't this Fullscreen mode stunning?</p>
                       <p className="opacity-40 hover:opacity-100 transition-opacity duration-300">Just like the real thing!</p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Immersive Empty Placeholder */
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center animate-slide-in relative z-10">
                <div className="w-32 h-32 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
                  <svg className="w-12 h-12 text-white/30 animate-pulse" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
                  </svg>
                </div>
                <h3 className="text-3xl font-black text-white mb-4 tracking-tight">Ready to Jam</h3>
                <p className="text-lg text-white/50 max-w-md leading-relaxed">
                  Hover here to search for tracks and start playing them in real-time sync with everyone in the room.
                </p>
              </div>
            )}
            
            {/* Playback Error Banner */}
            {playbackError && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-full max-w-lg bg-red-500/20 backdrop-blur-md border border-red-500/30 rounded-2xl p-4 text-white animate-fade-in z-40 shadow-2xl">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <span className="text-xl mt-0.5">⚠️</span>
                    <div>
                      <p className="font-bold">Playback Failed</p>
                      <p className="text-sm text-red-200 mt-1">{playbackError}</p>
                    </div>
                  </div>
                  <button onClick={() => setPlaybackError(null)} className="text-sm font-bold opacity-70 hover:opacity-100 uppercase cursor-pointer">
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Floating Action Buttons (Right Center) */}
          <div className="fixed top-1/2 right-6 -translate-y-1/2 flex flex-col gap-4 z-50">
            <button 
              onClick={() => setActivePanel(prev => prev === 'listeners' ? 'none' : 'listeners')}
              className={`p-4 rounded-full flex items-center justify-center transition-all duration-300 ${activePanel === 'listeners' ? 'bg-green-500 text-black shadow-[0_0_20px_rgba(34,197,94,0.4)] scale-110' : 'bg-black/50 backdrop-blur-md border border-white/10 text-white/70 hover:text-white hover:bg-white/20 hover:scale-105'}`}
              title="Listeners"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
              </svg>
            </button>
            <button 
              onClick={() => setActivePanel(prev => prev === 'chat' ? 'none' : 'chat')}
              className={`p-4 rounded-full flex items-center justify-center transition-all duration-300 ${activePanel === 'chat' ? 'bg-green-500 text-black shadow-[0_0_20px_rgba(34,197,94,0.4)] scale-110' : 'bg-black/50 backdrop-blur-md border border-white/10 text-white/70 hover:text-white hover:bg-white/20 hover:scale-105'}`}
              title="Room Chat"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z" />
              </svg>
            </button>
            <button 
              onClick={() => setActivePanel(prev => prev === 'queue' ? 'none' : 'queue')}
              className={`p-4 rounded-full flex items-center justify-center transition-all duration-300 relative ${activePanel === 'queue' ? 'bg-green-500 text-black shadow-[0_0_20px_rgba(34,197,94,0.4)] scale-110' : 'bg-black/50 backdrop-blur-md border border-white/10 text-white/70 hover:text-white hover:bg-white/20 hover:scale-105'}`}
              title="Queue"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 9H9V9h10v2zm-4 4H9v-2h6v2zm4-8H9V5h10v2z" />
              </svg>
              {queue.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-black">
                  {queue.length}
                </span>
              )}
            </button>
          </div>

          {/* Slide-out Panel View */}
          {activePanel !== 'none' && (
            <div className="fixed top-1/2 right-24 -translate-y-1/2 w-[380px] z-40 animate-slide-in">
              {activePanel === 'listeners' && (
                <div className="bg-black/60 backdrop-blur-3xl rounded-2xl border border-white/10 overflow-hidden shadow-2xl h-[450px]">
                  <ParticipantList
                    participants={participants}
                    currentUserId={user.userId}
                  />
                </div>
              )}
              {activePanel === 'chat' && (
                <div className="bg-black/60 backdrop-blur-3xl rounded-2xl border border-white/10 overflow-hidden shadow-2xl h-[600px] flex flex-col">
                  <Chat
                    messages={messages}
                    currentUserId={user.userId}
                    onSendMessage={handleSendMessage}
                  />
                </div>
              )}
              {activePanel === 'queue' && (
                <div className="bg-black/60 backdrop-blur-3xl rounded-2xl border border-white/10 overflow-hidden shadow-2xl h-[500px] flex flex-col">
                  <QueuePanel
                    queue={queue}
                    currentUserId={user.userId}
                    onRemoveTrack={(trackId) => socket.removeFromQueue(roomState.code, trackId)}
                  />
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Bottom Sticky Player Bar */}
      <Player
        playback={playback}
        localPosition={localPosition}
        localDuration={localDuration}
        isLocalPaused={localPaused}
        isHost={isHost}
        onPause={handlePause}
        onResume={handleResume}
        onSeek={handleSeek}
        player={spotifyPlayer}
        showLyrics={showLyrics}
        onToggleLyrics={() => setShowLyrics(!showLyrics)}
        onNext={handleNext}
        onPrev={handlePrev}
      />

      {/* Share Toast */}
      {showShareToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-green-500 text-black px-6 py-3 rounded-full font-bold shadow-2xl animate-slide-in flex items-center gap-2">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
          </svg>
          Room link copied to clipboard!
        </div>
      )}
    </div>
  );
}
