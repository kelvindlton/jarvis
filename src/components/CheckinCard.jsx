/**
 * CheckinCard — appears on Today's Brief when a check-in is due.
 * Walks the user through 2-3 questions conversationally, then updates the portrait.
 */
import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, ArrowRight, Check, X, Loader2 } from 'lucide-react';
import { generateCheckInQuestions, completeCheckIn } from '../services/checkin';
import { useUserProfile } from '../context/UserProfileContext';

const STEPS = { PROMPT: 'prompt', QUESTIONS: 'questions', PROCESSING: 'processing', DONE: 'done' };

export default function CheckinCard({ onComplete }) {
  const { profile, updateProfile } = useUserProfile();
  const [step,      setStep]      = useState(STEPS.PROMPT);
  const [questions, setQuestions] = useState([]);
  const [answers,   setAnswers]   = useState([]);
  const [current,   setCurrent]   = useState(0);
  const [input,     setInput]     = useState('');
  const [loading,   setLoading]   = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (step === STEPS.QUESTIONS) inputRef.current?.focus();
  }, [step, current]);

  async function handleStart() {
    setLoading(true);
    const qs = await generateCheckInQuestions(profile);
    setQuestions(qs);
    setAnswers([]);
    setCurrent(0);
    setInput('');
    setLoading(false);
    setStep(STEPS.QUESTIONS);
  }

  async function handleAnswer() {
    const trimmed = input.trim();
    if (!trimmed) return;

    const qa = [...answers, { q: questions[current], a: trimmed }];
    setAnswers(qa);
    setInput('');

    if (current < questions.length - 1) {
      setCurrent(i => i + 1);
    } else {
      // All questions answered — process
      setStep(STEPS.PROCESSING);
      await completeCheckIn(profile.id || '', profile, updateProfile, qa);
      setStep(STEPS.DONE);
      setTimeout(() => onComplete?.(), 1800);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAnswer();
    }
  }

  // ── PROMPT state — the teaser card ──────────────────────────────────────────
  if (step === STEPS.PROMPT) {
    return (
      <div style={{
        background: 'linear-gradient(135deg, #eff6ff 0%, #f5f3ff 100%)',
        border: '1px solid #c7d2fe',
        borderRadius: '14px',
        padding: '1.25rem 1.5rem',
        display: 'flex',
        alignItems: 'center',
        gap: '1rem',
      }}>
        <div style={{
          width: '42px', height: '42px', borderRadius: '50%', flexShrink: 0,
          background: 'linear-gradient(135deg, #3b82f6, #7c3aed)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <MessageCircle size={20} color="white" />
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem', color: '#1e1b4b' }}>
            Your advisor has a few questions
          </p>
          <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#6b7280' }}>
            2–3 quick questions to sharpen your insights — takes under 2 minutes.
          </p>
        </div>
        <button
          onClick={handleStart}
          disabled={loading}
          style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '0.5rem 1.25rem', borderRadius: '99px',
            background: 'linear-gradient(135deg, #3b82f6, #7c3aed)',
            color: 'white', border: 'none', cursor: loading ? 'default' : 'pointer',
            fontSize: '0.85rem', fontWeight: 700, flexShrink: 0,
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <>Start <ArrowRight size={14} /></>}
        </button>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── QUESTIONS state — conversational flow ────────────────────────────────────
  if (step === STEPS.QUESTIONS) {
    return (
      <div style={{
        background: 'white',
        border: '1px solid var(--border-color)',
        borderRadius: '14px',
        overflow: 'hidden',
      }}>
        {/* Progress bar */}
        <div style={{ height: '3px', background: '#e2e8f0' }}>
          <div style={{
            height: '100%',
            width: `${((current) / questions.length) * 100}%`,
            background: 'linear-gradient(to right, #3b82f6, #7c3aed)',
            transition: 'width 0.3s ease',
          }} />
        </div>

        <div style={{ padding: '1.5rem' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageCircle size={16} color="#7c3aed" />
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Check-in · {current + 1} of {questions.length}
              </span>
            </div>
            <button
              onClick={() => setStep(STEPS.PROMPT)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Previous answers */}
          {answers.map((qa, i) => (
            <div key={i} style={{ marginBottom: '0.75rem' }}>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 2px' }}>{qa.q}</p>
              <p style={{
                fontSize: '0.88rem', color: 'var(--text-primary)', margin: 0,
                background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: '8px',
              }}>{qa.a}</p>
            </div>
          ))}

          {/* Current question */}
          <p style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 0.875rem', lineHeight: 1.45 }}>
            {questions[current]}
          </p>

          {/* Input */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your answer… (Enter to continue)"
              rows={2}
              style={{
                flex: 1, resize: 'none', border: '1.5px solid #c7d2fe',
                borderRadius: '10px', padding: '0.625rem 0.875rem',
                fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit',
                lineHeight: 1.5, transition: 'border-color 0.15s',
              }}
              onFocus={e  => e.target.style.borderColor = '#7c3aed'}
              onBlur={e   => e.target.style.borderColor = '#c7d2fe'}
            />
            <button
              onClick={handleAnswer}
              disabled={!input.trim()}
              style={{
                width: '40px', height: '40px', borderRadius: '10px', flexShrink: 0,
                background: input.trim() ? 'linear-gradient(135deg, #3b82f6, #7c3aed)' : '#e2e8f0',
                border: 'none', cursor: input.trim() ? 'pointer' : 'default',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'background 0.15s',
              }}
            >
              <ArrowRight size={18} color={input.trim() ? 'white' : '#94a3b8'} />
            </button>
          </div>
          <p style={{ margin: '6px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Press Enter to continue • Skip with an empty answer
          </p>
        </div>
      </div>
    );
  }

  // ── PROCESSING state ─────────────────────────────────────────────────────────
  if (step === STEPS.PROCESSING) {
    return (
      <div style={{
        background: 'white', border: '1px solid var(--border-color)',
        borderRadius: '14px', padding: '2rem', textAlign: 'center',
      }}>
        <Loader2 size={28} color="#7c3aed" style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
          Updating your portrait…
        </p>
        <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Your next brief will reflect what you told us.
        </p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── DONE state ───────────────────────────────────────────────────────────────
  if (step === STEPS.DONE) {
    return (
      <div style={{
        background: '#f0fdf4', border: '1px solid #86efac',
        borderRadius: '14px', padding: '1.25rem 1.5rem',
        display: 'flex', alignItems: 'center', gap: '12px',
      }}>
        <div style={{
          width: '36px', height: '36px', borderRadius: '50%', background: '#10b981', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Check size={18} color="white" />
        </div>
        <div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '0.9rem', color: '#14532d' }}>Portrait updated</p>
          <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#16a34a' }}>
            Your next brief will be more specific to your current situation.
          </p>
        </div>
      </div>
    );
  }

  return null;
}
