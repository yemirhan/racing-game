import React, { useState, useRef, useEffect } from 'react';
import { useGameStore } from '../hooks/useGameState';
import { useWebSocket } from '../hooks/useWebSocket';

export default function Chat() {
  const { chatMessages, localPlayerId } = useGameStore();
  const { sendChat } = useWebSocket();
  const [input, setInput] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // Open chat with Enter, close with Escape
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      // Don't hijack Enter when another input/textarea is focused
      const tag = (document.activeElement as HTMLElement)?.tagName;
      const isChatInput = document.activeElement === inputRef.current;

      if (e.key === 'Enter' && !isOpen && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        setIsOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setInput('');
        inputRef.current?.blur();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (text.length > 0) {
      sendChat(text);
    }
    setInput('');
    setIsOpen(false);
    inputRef.current?.blur();
  }

  // Show last few messages even when closed
  const recentMessages = chatMessages.slice(-5);

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-40 w-[360px]" style={{ pointerEvents: isOpen ? 'auto' : 'none' }}>
      {/* Messages */}
      <div
        ref={scrollRef}
        className={`mb-2 flex flex-col gap-0.5 transition-all duration-200 ${
          isOpen ? 'max-h-48 overflow-y-auto' : 'max-h-28 overflow-hidden'
        }`}
      >
        {(isOpen ? chatMessages : recentMessages).map((msg) => (
          <div
            key={msg.id}
            className={`text-sm px-2 py-0.5 rounded ${
              isOpen ? 'bg-black/50' : 'bg-black/30'
            }`}
            style={{ pointerEvents: 'none' }}
          >
            <span className="font-bold" style={{ color: msg.color }}>
              {msg.name}
            </span>
            <span className="text-gray-200">: {msg.text}</span>
          </div>
        ))}
      </div>

      {/* Input */}
      {isOpen ? (
        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={200}
            placeholder="Type a message..."
            className="w-full bg-black/70 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 outline-none focus:border-gray-400"
          />
        </form>
      ) : (
        <div className="text-center text-gray-500 text-xs" style={{ pointerEvents: 'none' }}>
          Press Enter to chat
        </div>
      )}
    </div>
  );
}
