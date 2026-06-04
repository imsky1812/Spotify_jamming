import type { QueuedTrack } from '../types';

interface QueuePanelProps {
  queue: QueuedTrack[];
  onRemoveTrack: (trackId: string) => void;
  currentUserId: string;
}

export default function QueuePanel({ queue, onRemoveTrack, currentUserId }: QueuePanelProps) {
  if (queue.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center text-white/50">
        <svg className="w-16 h-16 mb-4 opacity-20" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
        </svg>
        <p className="font-medium text-lg text-white/70">The queue is empty</p>
        <p className="text-sm mt-2">Search for a song and add it to the queue to keep the party going!</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-5 border-b border-white/10 flex-shrink-0 flex items-center justify-between">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 24 24">
            <path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 9H9V9h10v2zm-4 4H9v-2h6v2zm4-8H9V5h10v2z" />
          </svg>
          Up Next
        </h2>
        <span className="text-xs font-medium px-2 py-1 bg-white/10 rounded-full text-white/70">
          {queue.length} {queue.length === 1 ? 'song' : 'songs'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 scrollbar-hide">
        <div className="flex flex-col gap-1">
          {queue.map((track, index) => (
            <div
              key={track.id}
              className="group relative flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.05] transition-all"
            >
              <div className="relative flex-shrink-0">
                <img
                  src={track.album.images[2]?.url || track.album.images[0]?.url}
                  alt={track.album.name}
                  className="w-12 h-12 rounded-md object-cover"
                />
                <div className="absolute -top-2 -left-2 w-5 h-5 bg-black/60 backdrop-blur-md rounded-full flex items-center justify-center text-[10px] font-bold text-white border border-white/10">
                  {index + 1}
                </div>
              </div>
              
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-white truncate">{track.name}</p>
                <p className="text-xs text-white/60 truncate mt-0.5">
                  {track.artists.map((a) => a.name).join(', ')}
                </p>
                <p className="text-[10px] text-white/40 mt-1 flex items-center gap-1">
                  Added by {track.addedBy.userId === currentUserId ? 'You' : track.addedBy.displayName}
                </p>
              </div>

              <button
                onClick={() => onRemoveTrack(track.id)}
                className="opacity-0 group-hover:opacity-100 p-2 rounded-full hover:bg-red-500/20 text-white/40 hover:text-red-400 transition-all flex-shrink-0"
                title="Remove from queue"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
