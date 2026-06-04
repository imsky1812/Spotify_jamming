import type { Participant } from '../types';

interface ParticipantListProps {
  participants: Participant[];
  currentUserId: string;
}

const AVATAR_COLORS = [
  'from-indigo-500 to-violet-500',
  'from-blue-500 to-cyan-500',
  'from-emerald-500 to-teal-500',
  'from-pink-500 to-rose-500',
  'from-amber-500 to-orange-500',
  'from-fuchsia-500 to-purple-500',
];

function getAvatarColor(index: number) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}

export default function ParticipantList({ participants, currentUserId }: ParticipantListProps) {
  return (
    <div
      className="flex flex-col animate-slide-in h-full overflow-hidden"
      id="participant-list"
      style={{ animationDelay: '0.1s' }}
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between flex-shrink-0 bg-black/20">
        <h3 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
          <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 24 24">
            <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
          </svg>
          Listeners
        </h3>
        <span className="text-xs text-white/40 font-medium px-2 py-0.5 rounded-full bg-white/5 border border-white/5">
          {participants.length} {participants.length === 1 ? 'person' : 'people'}
        </span>
      </div>

      {/* Participant List */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1 custom-scrollbar max-h-[160px]">
        {participants.map((participant, index) => (
          <div
            key={participant.userId}
            className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/5 transition-colors duration-200 group cursor-default"
            id={`participant-${participant.userId}`}
          >
            {/* Avatar */}
            <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${getAvatarColor(index)} flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm relative`}>
              {participant.displayName.charAt(0).toUpperCase()}
            </div>

            {/* Name + Tags */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold text-white/90 truncate group-hover:text-white transition-colors">
                  {participant.displayName}
                </span>
                {participant.userId === currentUserId && (
                  <span className="text-[9px] font-bold text-black bg-white/90 px-1.5 py-0.5 rounded-sm uppercase tracking-wider">
                    You
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                {participant.isHost ? (
                  <>
                    <span className="text-[10px] font-semibold text-green-400 tracking-wide">Host</span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] font-medium text-white/40 tracking-wide">Listener</span>
                  </>
                )}
              </div>
            </div>

            {/* Online status indicator */}
            <span className="relative flex h-2 w-2 flex-shrink-0 mr-1">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-40" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
