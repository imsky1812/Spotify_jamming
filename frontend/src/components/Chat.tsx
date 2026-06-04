import { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '../types';

interface ChatProps {
  messages: ChatMessage[];
  currentUserId: string;
  onSendMessage: (message: string) => void;
}

export default function Chat({ messages, currentUserId, onSendMessage }: ChatProps) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSendMessage(input.trim());
    setInput('');
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div
      className="flex flex-col animate-slide-in flex-1 h-full overflow-hidden"
      style={{ animationDelay: '0.2s' }}
      id="chat"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between flex-shrink-0 bg-black/20">
        <h3 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
          <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 24 24">
            <path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z" />
          </svg>
          Room Chat
        </h3>
        <span className="text-xs text-white/40 font-medium px-2 py-0.5 rounded-full bg-white/5 border border-white/5">
          {messages.length} messages
        </span>
      </div>

      {/* Messages */}
      <div ref={containerRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-5 min-h-0 custom-scrollbar">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center py-10">
            <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-white/30" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
              </svg>
            </div>
            <p className="text-sm font-bold text-white/70">
              It's quiet here...
            </p>
            <p className="text-xs text-white/40 mt-1.5 max-w-[200px] leading-relaxed">
              Start the conversation. Share your thoughts on the track!
            </p>
          </div>
        )}

        {messages.map((msg) => {
          const isOwn = msg.userId === currentUserId;
          return (
            <div
              key={msg.id}
              className={`flex gap-3 ${isOwn ? 'justify-end' : 'justify-start'} items-end animate-fade-in group`}
            >
              {!isOwn && (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0 shadow-sm mb-5">
                  {msg.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} max-w-[75%]`}>
                {!isOwn && (
                  <span className="text-[11px] text-white/60 font-semibold mb-1 ml-1">
                    {msg.displayName}
                  </span>
                )}
                <div
                  className={`px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed shadow-sm backdrop-blur-md ${
                    isOwn
                      ? 'bg-white/20 text-white rounded-br-sm border border-white/10'
                      : 'bg-white/5 text-white rounded-bl-sm border border-white/5'
                  }`}
                  style={{ wordBreak: 'break-word' }}
                >
                  {msg.message}
                </div>
                <span className="text-[10px] text-white/30 mt-1.5 mx-1 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                  {formatTime(msg.timestamp)}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="px-4 py-4 border-t border-white/10 bg-black/20 flex-shrink-0">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 bg-white/5 border border-white/10 text-white placeholder-white/30 text-sm py-3 px-5 rounded-full focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500 transition-all"
            maxLength={500}
            id="chat-input"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 bg-green-500 text-black disabled:opacity-30 disabled:bg-white/10 disabled:text-white/30 disabled:cursor-not-allowed hover:scale-105 active:scale-95 transition-all cursor-pointer"
            id="chat-send-btn"
          >
            <svg className="w-5 h-5 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
      </form>
    </div>
  );
}
