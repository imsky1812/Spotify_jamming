import { useState, useRef, useEffect } from 'react';
import type { SpotifyTrack } from '../types';
import { searchTracks } from '../lib/spotify';

interface TrackSearchProps {
  accessToken: string;
  onPlayTrack: (track: SpotifyTrack) => void;
  onQueueTrack: (track: SpotifyTrack) => void;
}

export default function TrackSearch({ accessToken, onPlayTrack, onQueueTrack }: TrackSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SpotifyTrack[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setShowResults(false);
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const data = await searchTracks(query, accessToken, 8);
        setResults(data.tracks.items);
        setShowResults(true);
      } catch (err) {
        console.error('Search error:', err);
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, accessToken]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePlay = (track: SpotifyTrack) => {
    onPlayTrack(track);
    setQuery('');
    setResults([]);
    setShowResults(false);
  };

  const handleQueue = (e: React.MouseEvent, track: SpotifyTrack) => {
    e.stopPropagation();
    onQueueTrack(track);
    setQuery('');
    setResults([]);
    setShowResults(false);
  };

  return (
    <div ref={containerRef} className="relative w-full" id="track-search">
      <div className="relative">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[rgba(148,163,184,0.5)]"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setShowResults(true)}
          placeholder="Search for a song..."
          className="input-glass pl-11 pr-10"
          id="track-search-input"
          autoComplete="off"
          spellCheck={false}
        />
        {isSearching && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="w-5 h-5 border-2 border-[var(--color-accent-violet)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* Search Results Dropdown */}
      {showResults && results.length > 0 && (
        <div className="absolute top-full mt-2 w-full glass-strong rounded-2xl p-2 z-50 max-h-[380px] overflow-y-auto animate-fade-in shadow-2xl border border-white/10 flex flex-col gap-1">
          {results.map((track) => (
            <div
              key={track.uri}
              onClick={() => handlePlay(track)}
              className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.07] active:bg-white/[0.12] transition-all duration-200 text-left group cursor-pointer"
              id={`track-result-${track.uri}`}
            >
              <img
                src={track.album.images[2]?.url || track.album.images[0]?.url}
                alt={track.album.name}
                className="w-11 h-11 rounded-lg object-cover flex-shrink-0 group-hover:scale-105 transition-transform duration-300"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate group-hover:text-[var(--color-accent-cyan)] transition-colors">
                  {track.name}
                </p>
                <p className="text-xs text-[rgba(148,163,184,0.6)] truncate mt-0.5">
                  {track.artists.map((a) => a.name).join(', ')} •{' '}
                  {track.album.name}
                </p>
              </div>
              <span className="text-xs text-[rgba(148,163,184,0.4)] flex-shrink-0 tabular-nums group-hover:hidden">
                {formatDuration(track.duration_ms)}
              </span>
              <button
                onClick={(e) => handleQueue(e, track)}
                className="hidden group-hover:flex items-center gap-1 px-3 py-1.5 bg-green-500/20 text-green-400 hover:bg-green-500 hover:text-black rounded-lg text-xs font-bold transition-all"
                title="Add to Queue"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Queue
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
