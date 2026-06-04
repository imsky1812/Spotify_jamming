import { useState, useMemo, useEffect } from 'react';
import type { PlaybackState } from '../types';

interface PlayerProps {
  playback: PlaybackState;
  localPosition: number;
  localDuration: number;
  isLocalPaused: boolean;
  isHost: boolean;
  onPause: () => void;
  onResume: () => void;
  onSeek: (positionMs: number) => void;
  player?: any;
  showLyrics?: boolean;
  onToggleLyrics?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
}

export default function Player({
  playback,
  localPosition,
  localDuration,
  isLocalPaused,
  isHost,
  onPause,
  onResume,
  onSeek,
  player,
  showLyrics,
  onToggleLyrics,
  onNext,
  onPrev,
}: PlayerProps) {
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekValue, setSeekValue] = useState(0);

  const [volume, setVolume] = useState(50);
  const [isMuted, setIsMuted] = useState(false);
  const [prevVolume, setPrevVolume] = useState(50);
  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);

  // Sync volume with SDK player
  useEffect(() => {
    if (player && typeof player.setVolume === 'function') {
      player.setVolume((isMuted ? 0 : volume) / 100).catch((err: any) => {
        console.warn('Failed to set player volume:', err);
      });
    }
  }, [volume, isMuted, player]);

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    if (val > 0) setIsMuted(false);
  };

  const toggleMute = () => {
    if (isMuted) {
      setVolume(prevVolume);
      setIsMuted(false);
    } else {
      setPrevVolume(volume);
      setIsMuted(true);
    }
  };

  const handlePrev = () => {
    if (onPrev) {
      onPrev();
    } else if (player && typeof player.previousTrack === 'function') {
      player.previousTrack().catch(console.error);
    }
  };

  const handleNext = () => {
    if (onNext) {
      onNext();
    } else if (player && typeof player.nextTrack === 'function') {
      player.nextTrack().catch(console.error);
    }
  };

  const position = isSeeking ? seekValue : localPosition;
  const duration = localDuration || 0;
  const progressPercent = duration > 0 ? (position / duration) * 100 : 0;

  const formattedPosition = useMemo(() => formatTime(position), [position]);
  const formattedDuration = useMemo(() => formatTime(duration), [duration]);

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsSeeking(true);
    setSeekValue(Number(e.target.value));
  };

  const handleSeekEnd = () => {
    if (isHost) {
      onSeek(seekValue);
    }
    setIsSeeking(false);
  };

  const albumArt = playback.albumArt;
  const trackName = playback.trackName || 'No track playing';
  const artistName = playback.artistName || 'Select a song to start jamming';
  const hasTrack = !!playback.trackUri;

  return (
    <div 
      className="fixed bottom-0 left-0 right-0 h-[100px] bg-gradient-to-t from-black/90 via-black/60 to-transparent z-50 flex flex-col justify-end px-4 pb-4 select-none animate-slide-in"
      id="player"
    >
      <div className="flex items-center justify-between max-w-screen-2xl mx-auto w-full gap-4">
        {/* Left: Album Art & Track Info */}
        <div className="flex items-center gap-4 w-[30%] min-w-[180px] z-10">
          {albumArt ? (
            <img
              src={albumArt}
              alt={trackName}
              className="w-16 h-16 rounded-md object-cover shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
              id="album-art"
            />
          ) : (
            <div className="w-16 h-16 rounded-md bg-white/10 flex items-center justify-center flex-shrink-0">
              <svg className="w-8 h-8 text-white/30" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
              </svg>
            </div>
          )}
          <div className="min-w-0 flex-1 flex flex-col justify-center">
            <h4 className="text-[15px] font-bold text-white truncate hover:underline cursor-pointer" id="track-name">
              {trackName}
            </h4>
            <p className="text-[13px] text-gray-400 truncate mt-0.5 hover:underline cursor-pointer hover:text-white transition-colors" id="artist-name">
              {artistName}
            </p>
          </div>
          {hasTrack && (
            <button className="text-gray-400 hover:text-white transition-colors p-2 hidden sm:block">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </button>
          )}
        </div>

        {/* Center: Playback Controls & Progress Bar */}
        <div className="flex flex-col items-center justify-center w-[40%] max-w-[600px] z-10 gap-1">
          {/* Buttons */}
          <div className="flex items-center gap-6">
            {/* Shuffle */}
            <button
              onClick={() => hasTrack && setIsShuffle(!isShuffle)}
              disabled={!hasTrack}
              className={`transition-all disabled:opacity-30 cursor-pointer ${
                isShuffle ? 'text-green-500' : 'text-gray-400 hover:text-white'
              }`}
              title="Shuffle"
            >
              <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
            </button>

            {/* Previous */}
            <button
              onClick={handlePrev}
              disabled={!hasTrack}
              className="text-gray-400 hover:text-white disabled:opacity-30 transition-all cursor-pointer"
              title="Previous"
            >
              <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
              </svg>
            </button>

            {/* Play/Pause */}
            <button
              onClick={isLocalPaused ? onResume : onPause}
              disabled={!hasTrack}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-white text-black hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100 cursor-pointer"
              id="play-pause-btn"
              title={isLocalPaused ? 'Play' : 'Pause'}
            >
              {isLocalPaused ? (
                <svg className="w-6 h-6 ml-1" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                </svg>
              )}
            </button>

            {/* Next */}
            <button
              onClick={handleNext}
              disabled={!hasTrack}
              className="text-gray-400 hover:text-white disabled:opacity-30 transition-all cursor-pointer"
              title="Next"
            >
              <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 18l8.5-6L6 6zm9-12h2v12h-2z" />
              </svg>
            </button>

            {/* Repeat */}
            <button
              onClick={() => hasTrack && setIsRepeat(!isRepeat)}
              disabled={!hasTrack}
              className={`transition-all disabled:opacity-30 cursor-pointer ${
                isRepeat ? 'text-green-500' : 'text-gray-400 hover:text-white'
              }`}
              title="Repeat"
            >
              <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H17" />
              </svg>
            </button>
          </div>

          {/* Progress Bar */}
          <div className="w-full flex items-center gap-2 group/progress">
            <span className="text-[11px] text-gray-400 font-medium tabular-nums min-w-[35px] text-right">{formattedPosition}</span>
            <div className="flex-1 relative h-1.5 rounded-full bg-white/20 flex items-center">
              <div
                className="absolute h-full rounded-full bg-white group-hover/progress:bg-green-500 transition-colors"
                style={{ width: `${progressPercent}%` }}
              />
              <div 
                className="absolute h-3 w-3 bg-white rounded-full shadow opacity-0 group-hover/progress:opacity-100 transition-opacity transform -translate-x-1.5"
                style={{ left: `${progressPercent}%` }}
              />
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={position}
                onChange={handleSeekChange}
                onMouseUp={handleSeekEnd}
                onTouchEnd={handleSeekEnd}
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
                disabled={!hasTrack}
                id="progress-bar"
              />
            </div>
            <span className="text-[11px] text-gray-400 font-medium tabular-nums min-w-[35px]">{formattedDuration}</span>
          </div>
        </div>

        {/* Right: Sync Status & Volume */}
        <div className="flex items-center justify-end gap-3 w-[30%] min-w-[180px] z-10">
          {/* Sync Info */}
          <div className="hidden lg:flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 transition-colors cursor-default mr-1">
            <svg className={`w-3.5 h-3.5 ${isHost ? 'text-violet-400' : 'text-blue-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
            <span className="text-[11px] font-semibold text-white/90 truncate max-w-[100px]">{isHost ? 'Broadcasting' : 'Listening'}</span>
          </div>

          {/* Lyrics Button */}
          {hasTrack && (
            <button
              onClick={onToggleLyrics}
              className={`transition-colors p-1.5 rounded-full flex items-center justify-center cursor-pointer ${showLyrics ? 'bg-green-500 text-black' : 'text-gray-400 hover:text-white hover:bg-white/10'}`}
              title="Lyrics"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </button>
          )}

          {/* Volume controls */}
          <div className="flex items-center gap-2 group/volume w-32 justify-end">
            <button
              onClick={toggleMute}
              disabled={!hasTrack}
              className="text-gray-400 hover:text-white transition-colors disabled:opacity-30 cursor-pointer flex-shrink-0"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                </svg>
              ) : volume < 40 ? (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 5.161 12 6v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 5.161 12 6v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728" />
                </svg>
              )}
            </button>
            <div className="relative w-[90px] h-1.5 bg-white/20 rounded-full flex items-center">
              <div
                className="absolute h-full bg-white group-hover/volume:bg-green-500 rounded-full transition-colors"
                style={{ width: `${isMuted ? 0 : volume}%` }}
              />
              <div 
                className="absolute h-3 w-3 bg-white rounded-full shadow opacity-0 group-hover/volume:opacity-100 transition-opacity transform -translate-x-1.5"
                style={{ left: `${isMuted ? 0 : volume}%` }}
              />
              <input
                type="range"
                min={0}
                max={100}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
                disabled={!hasTrack}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
