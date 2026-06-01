import React, { useState, useRef, useEffect, useMemo } from 'react';
import { MessageSquare, Send, X, Bot, Loader2, Paperclip, ChevronDown } from 'lucide-react';
import { useAIChat }         from '../hooks/useAIChat';
import { useUserProfile }    from '../context/UserProfileContext';
import { buildSystemPrompt } from '../services/ai';

const SUBMISSION_TYPES = [
  { id: 'article',    label: 'Article',    prompt: 'Interpret this article through my professional context. What does it mean for my career and work specifically?' },
  { id: 'job',        label: 'Job Listing', prompt: 'Analyze this job listing. What skills are in demand, how does it compare to my profile, and what does it signal about the market?' },
  { id: 'tool',       label: 'Tool / Product', prompt: 'Evaluate this tool or product for me. Is it relevant to my stack and work? Should I try it?' },
  { id: 'competitor', label: 'Competitor', prompt: 'Interpret this competitor announcement relative to my work context. What are the strategic implications for me?' },
  { id: 'note',       label: 'Note',       prompt: 'I want to share this observation. What does it mean for my career direction?' },
];

// Static welcome — not sent to API; just anchors the conversation for the user
const WELCOME = {
  id: 0,
  sender: 'system',
  text: "I'm monitoring this page's context. Ask me anything about the signals, market data, or strategy shown here.",
};

// Lightweight markdown renderer: **bold**, bullet normalisation, line breaks
function Markdown({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**')
          ? <strong key={i}>{p.slice(2, -2)}</strong>
          : p
      )}
    </span>
  );
}

export default function FloatingChat({ pageContext = '' }) {
  const { profile }  = useUserProfile();
  const [open, setOpen]             = useState(false);
  const [input, setInput]           = useState('');
  const [unread, setUnread]         = useState(0);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitType, setSubmitType] = useState('article');
  const [submitText, setSubmitText] = useState('');
  const messagesEndRef              = useRef(null);
  const inputRef                    = useRef(null);
  const submitRef                   = useRef(null);

  // Rebuild system prompt whenever profile or page changes
  // taskType 'chat' injects Layers 1–7 of the Professional Portrait
  const systemPrompt = useMemo(
    () => buildSystemPrompt(profile, pageContext, 'chat'),
    [profile, pageContext]
  );

  const { messages, send, streaming } = useAIChat(systemPrompt);

  // Combine static welcome + real AI messages for display
  const displayMessages = [WELCOME, ...messages];

  useEffect(() => {
    if (open) { setUnread(0); setTimeout(() => inputRef.current?.focus(), 60); }
    if (!open) setSubmitOpen(false);
  }, [open]);

  useEffect(() => {
    if (submitOpen) setTimeout(() => submitRef.current?.focus(), 60);
  }, [submitOpen]);

  useEffect(() => {
    if (open) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayMessages, open]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || streaming) return;
    const text = input.trim();
    setInput('');
    await send(text);
    if (!open) setUnread(n => n + 1);
  };

  const handleSubmitContent = async () => {
    const content = submitText.trim();
    if (!content || streaming) return;
    const typeConfig = SUBMISSION_TYPES.find(t => t.id === submitType) || SUBMISSION_TYPES[0];
    const message = `[${typeConfig.label} Submission]\n\n${content}\n\n${typeConfig.prompt}`;
    setSubmitText('');
    setSubmitOpen(false);
    await send(message);
    if (!open) setUnread(n => n + 1);
  };

  return (
    <>
      {/* ── Chat modal ── */}
      {open && (
        <div
          className="animate-fade-in"
          style={{
            position: 'fixed', bottom: 'calc(52px + 2.5rem)', right: '2rem',
            width: '370px', height: '490px',
            background: 'white', borderRadius: '16px',
            boxShadow: '0 20px 60px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.06)',
            display: 'flex', flexDirection: 'column', overflow: 'hidden', zIndex: 200,
          }}
        >
          {/* Header */}
          <div style={{ padding: '0.875rem 1.125rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px', background: '#f8fafc', flexShrink: 0 }}>
            <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Bot size={15} color="#3b82f6" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>Jarvis Intelligence</div>
              <div style={{ fontSize: '0.68rem', color: streaming ? '#f59e0b' : '#10b981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: streaming ? '#f59e0b' : '#10b981', display: 'inline-block' }} />
                {streaming ? 'Thinking…' : `Online · Context-aware${pageContext ? ` · ${pageContext}` : ''}`}
              </div>
            </div>
            <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px', display: 'flex' }}>
              <X size={15} />
            </button>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {displayMessages.map(msg => (
              <div key={msg.id} style={{ display: 'flex', justifyContent: msg.sender === 'user' ? 'flex-end' : 'flex-start', gap: '7px', alignItems: 'flex-end' }}>
                {msg.sender === 'system' && (
                  <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginBottom: '2px' }}>
                    <Bot size={11} color="#3b82f6" />
                  </div>
                )}
                <div style={{ maxWidth: '80%', padding: '0.5rem 0.75rem', borderRadius: msg.sender === 'user' ? '10px 10px 2px 10px' : '10px 10px 10px 2px', background: msg.sender === 'user' ? '#3b82f6' : '#f1f5f9', color: msg.sender === 'user' ? 'white' : 'var(--text-primary)', fontSize: '0.825rem' }}>
                  {msg.sender === 'system'
                    ? <Markdown text={msg.text || (streaming && msg.id === displayMessages[displayMessages.length - 1]?.id ? '▍' : '…')} />
                    : msg.text
                  }
                </div>
                {msg.sender === 'user' && (
                  <div style={{ width: '22px', height: '22px', borderRadius: '50%', overflow: 'hidden', flexShrink: 0, marginBottom: '2px', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {profile.name
                      ? <span style={{ fontSize: '0.6rem', fontWeight: 700, color: '#64748b' }}>{profile.name[0].toUpperCase()}</span>
                      : <img src="https://i.pravatar.cc/150?img=11" alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    }
                  </div>
                )}
              </div>
            ))}

            {/* Typing indicator — only while streaming and last message is still empty */}
            {streaming && displayMessages[displayMessages.length - 1]?.text === '' && (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '7px' }}>
                <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Bot size={11} color="#3b82f6" />
                </div>
                <div style={{ padding: '0.5rem 0.75rem', borderRadius: '10px 10px 10px 2px', background: '#f1f5f9', display: 'flex', gap: '3px', alignItems: 'center' }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#94a3b8', animation: 'typingBounce 1.2s infinite', animationDelay: `${i * 0.2}s` }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Content submission panel */}
          {submitOpen && (
            <div style={{ padding: '0.75rem', borderTop: '1px solid var(--border-color)', background: '#faf5ff', flexShrink: 0 }}>
              {/* Type selector */}
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                {SUBMISSION_TYPES.map(t => (
                  <button key={t.id} onClick={() => setSubmitType(t.id)} style={{
                    padding: '2px 8px', borderRadius: '99px', fontSize: '0.7rem', fontWeight: 600,
                    border: submitType === t.id ? '1.5px solid #7c3aed' : '1.5px solid #e9d5ff',
                    background: submitType === t.id ? '#7c3aed' : 'white',
                    color: submitType === t.id ? 'white' : '#7c3aed',
                    cursor: 'pointer',
                  }}>
                    {t.label}
                  </button>
                ))}
              </div>
              {/* Paste area */}
              <textarea
                ref={submitRef}
                value={submitText}
                onChange={e => setSubmitText(e.target.value)}
                placeholder="Paste article, job listing, tool page, or any content…"
                rows={4}
                style={{ width: '100%', borderRadius: '8px', border: '1.5px solid #e9d5ff', padding: '0.5rem 0.625rem', fontSize: '0.8rem', resize: 'none', outline: 'none', fontFamily: 'inherit', lineHeight: 1.5, background: 'white', boxSizing: 'border-box' }}
                onFocus={e => e.target.style.borderColor = '#7c3aed'}
                onBlur={e  => e.target.style.borderColor = '#e9d5ff'}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '0.4rem' }}>
                <button onClick={() => setSubmitOpen(false)} style={{ padding: '0.3rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'white', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--text-muted)' }}>Cancel</button>
                <button onClick={handleSubmitContent} disabled={!submitText.trim() || streaming} style={{ padding: '0.3rem 0.875rem', borderRadius: '6px', border: 'none', background: submitText.trim() && !streaming ? '#7c3aed' : '#e9d5ff', color: 'white', fontSize: '0.75rem', fontWeight: 600, cursor: submitText.trim() && !streaming ? 'pointer' : 'default' }}>
                  Interpret →
                </button>
              </div>
            </div>
          )}

          {/* Input */}
          <form onSubmit={handleSend} style={{ padding: '0.75rem', borderTop: '1px solid var(--border-color)', display: 'flex', gap: '8px', alignItems: 'center', background: 'white', flexShrink: 0 }}>
            {/* Paperclip — toggle submission panel */}
            <button
              type="button"
              onClick={() => setSubmitOpen(o => !o)}
              title="Submit content for interpretation"
              style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1.5px solid var(--border-color)', background: submitOpen ? '#faf5ff' : 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.15s' }}
            >
              <Paperclip size={13} color={submitOpen ? '#7c3aed' : 'var(--text-muted)'} />
            </button>
            <input
              ref={inputRef}
              type="text"
              placeholder={streaming ? 'Jarvis is responding…' : 'Ask about this page…'}
              value={input}
              onChange={e => setInput(e.target.value)}
              disabled={streaming}
              style={{ flex: 1, padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1.5px solid var(--border-color)', outline: 'none', fontSize: '0.825rem', color: 'var(--text-primary)', background: '#f8fafc', transition: 'border-color 0.15s', opacity: streaming ? 0.6 : 1 }}
              onFocus={e  => e.target.style.borderColor = '#3b82f6'}
              onBlur={e   => e.target.style.borderColor = 'var(--border-color)'}
            />
            <button
              type="submit"
              disabled={!input.trim() || streaming}
              style={{ width: '32px', height: '32px', borderRadius: '8px', background: input.trim() && !streaming ? '#3b82f6' : '#e5e7eb', border: 'none', cursor: input.trim() && !streaming ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'background 0.15s' }}
            >
              {streaming
                ? <Loader2 size={13} color="#94a3b8" style={{ animation: 'spin 1s linear infinite' }} />
                : <Send size={13} color="white" style={{ marginLeft: '1px' }} />
              }
            </button>
          </form>
        </div>
      )}

      {/* ── Floating button ── */}
      <button
        onClick={() => setOpen(o => !o)}
        title="Ask Jarvis"
        style={{ position: 'fixed', bottom: '2rem', right: '2rem', width: '50px', height: '50px', borderRadius: '50%', background: open ? '#1d4ed8' : '#3b82f6', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 20px rgba(59,130,246,0.4)', transition: 'background 0.2s, transform 0.2s', zIndex: 201, transform: open ? 'scale(0.92)' : 'scale(1)' }}
      >
        {open ? <X size={19} color="white" /> : <MessageSquare size={19} color="white" />}
        {!open && unread > 0 && (
          <span style={{ position: 'absolute', top: '-2px', right: '-2px', width: '17px', height: '17px', borderRadius: '50%', background: '#ef4444', color: 'white', fontSize: '0.6rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid white' }}>
            {unread}
          </span>
        )}
      </button>

      <style>{`
        @keyframes typingBounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-4px)} }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </>
  );
}
