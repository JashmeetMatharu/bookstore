import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, MessageCircle, Send, ShoppingBag, Trash2, X } from 'lucide-react';
import type { Book, ChatMessage } from '../lib/types';
import { formatMoney } from '../lib/types';
import { authFetch, optionalAuthFetch } from '../lib/firebase';
import { BookCover } from './BookCover';

const DEFAULT_PROMPTS = [
  'Suggest a romantic book with a happy ending.',
  'I want a psychological thriller.',
  'Recommend fantasy books for beginners.',
  'I am feeling stressed. Recommend a comforting book.',
];

interface LumiChatWidgetProps {
  open: boolean;
  isSignedIn: boolean;
  initialPrompt?: string;
  onToggleOpen: (open: boolean) => void;
  onClearInitialPrompt: () => void;
  onSelectBook: (book: Book) => void;
  onAddToCart: (book: Book) => void;
}

export function LumiChatWidget({
  open,
  isSignedIn,
  initialPrompt,
  onToggleOpen,
  onClearInitialPrompt,
  onSelectBook,
  onAddToCart,
}: LumiChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello — I am Lumi, your reading companion at The Literary Haven. Tell me your mood, a favourite genre, or a budget, and I will suggest titles directly from our shelves.',
      followUpPrompts: DEFAULT_PROMPTS,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const sessionKeyRef = useRef(`guest-${Math.random().toString(36).slice(2, 10)}`);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSignedIn || !open) return;
    let active = true;
    (async () => {
      try {
        const res = await authFetch('/api/chatbot/history');
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.messages) && data.messages.length > 0) {
          setMessages(data.messages);
        }
      } catch {
        // Keep welcome message gracefully
      }
    })();
    return () => {
      active = false;
    };
  }, [isSignedIn, open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;
    setError('');
    setInput('');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const res = await optionalAuthFetch('/api/chatbot/message', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          sessionKey: sessionKeyRef.current,
          history: nextHistory
            .filter((m) => m.id !== 'welcome')
            .slice(-8)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Lumi could not respond right now.');
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          recommendedBooks: data.recommendedBooks || [],
          followUpPrompts: data.followUpPrompts || [],
        },
      ]);
    } catch {
      setError('Unable to reach Lumi right now. Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && initialPrompt) {
      void sendMessage(initialPrompt);
      onClearInitialPrompt();
    }
  }, [open, initialPrompt]);

  const handleClear = async () => {
    setError('');
    if (isSignedIn) {
      try {
        await authFetch('/api/chatbot/history', { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content:
          'Fresh page! Tell me what kind of world you would like to step into today.',
        followUpPrompts: DEFAULT_PROMPTS,
      },
    ]);
  };

  const lastAssistantPrompts =
    [...messages].reverse().find((m) => m.role === 'assistant')?.followUpPrompts ?? DEFAULT_PROMPTS;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => onToggleOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#0D1B2A] text-[#F4F1DE] shadow-xl hover:bg-[#1B263B] border border-[#D4C4A8]/40 transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
          aria-label="Open Lumi AI Reading Companion"
        >
          <MessageCircle className="w-5 h-5 text-[#D4C4A8]" />
          <span className="text-sm font-medium whitespace-nowrap">Ask Lumi</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Lumi — Your AI Reading Companion"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[400px] h-[580px] max-h-[82vh] z-50 flex flex-col rounded-xl overflow-hidden shadow-2xl border border-[#D4C4A8] bg-[#F4F1DE]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 bg-[#0D1B2A] text-[#F4F1DE]">
            <div className="flex items-center gap-2.5 min-w-0">
              <BookOpen className="w-5 h-5 text-[#D4C4A8] shrink-0" />
              <div className="min-w-0">
                <h3 className="font-serif text-base font-semibold leading-tight truncate">
                  Lumi
                </h3>
                <p className="text-[11px] text-[#D4C4A8] truncate">
                  Your AI Reading Companion
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleClear}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-1.5 rounded-md text-[#D4C4A8] hover:bg-[#1B263B] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onToggleOpen(false)}
                aria-label="Close chat"
                className="p-1.5 rounded-md text-[#F4F1DE] hover:bg-[#1B263B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#415A77] text-[#F4F1DE]'
                      : 'bg-white/85 text-[#0D1B2A] border border-[#D4C4A8]'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.recommendedBooks && msg.recommendedBooks.length > 0 && (
                  <div className="mt-2.5 w-full space-y-2">
                    {msg.recommendedBooks.map((bk) => (
                      <div
                        key={bk.id}
                        className="flex gap-3 p-2.5 rounded-lg bg-[#EBE6CC]/80 border border-[#D4C4A8] items-center"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectBook(bk);
                            onToggleOpen(false);
                          }}
                          className="w-11 shrink-0 cursor-pointer"
                        >
                          <BookCover book={bk} compact />
                        </button>
                        <div className="flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBook(bk);
                              onToggleOpen(false);
                            }}
                            className="text-left font-serif text-sm font-semibold leading-tight text-[#0D1B2A] hover:text-[#415A77] line-clamp-1 cursor-pointer"
                          >
                            {bk.title}
                          </button>
                          <p className="text-[11px] text-[#1B263B]/70 truncate">
                            {bk.authors.map((a) => a.name).join(', ')} · {formatMoney(bk.finalPriceCents)}
                          </p>
                          <p className="text-[11px] text-[#5C7260]">
                            {bk.stockQuantity > 0 ? `${bk.stockQuantity} in stock` : 'Out of stock'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={bk.stockQuantity <= 0}
                          onClick={() => onAddToCart(bk)}
                          aria-label={`Add ${bk.title} to bag`}
                          className="p-2 rounded-md bg-[#415A77] text-[#F4F1DE] hover:bg-[#1B263B] disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-start">
                <div className="rounded-xl px-4 py-3 bg-white/85 border border-[#D4C4A8] text-xs text-[#415A77]">
                  Lumi is browsing the shelves...
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-red-800 bg-red-50 border border-red-200 px-3 py-2 rounded-md">
                {error}
              </p>
            )}
          </div>

          {/* Suggested Prompts */}
          {lastAssistantPrompts.length > 0 && !loading && (
            <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
              {lastAssistantPrompts.slice(0, 3).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="text-[11px] px-3 py-1.5 rounded-md border border-[#D4C4A8] bg-white/70 text-[#1B263B] hover:bg-[#D4C4A8]/40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 p-3 border-t border-[#D4C4A8] bg-[#EBE6CC]/70"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about mood, genre, or budget..."
              className="flex-1 px-3 py-2 rounded-md border border-[#D4C4A8] bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-[#415A77]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="p-2.5 rounded-md bg-[#0D1B2A] text-[#F4F1DE] hover:bg-[#1B263B] disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
