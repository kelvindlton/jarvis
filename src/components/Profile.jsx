import React, { useState, useEffect } from 'react';
import { usePersistedState } from '../hooks/usePersistedState';
import { useAuth } from '../context/AuthContext';
import { useUserProfile } from '../context/UserProfileContext';
import { INDUSTRY_LABELS, calcPortraitCompleteness, getTopInterests } from '../utils/profileHelpers';
import {
  User, Globe, Bell, Shield, Database, ChevronRight,
  Check, Edit2, X, Zap, Activity, Brain, TrendingUp,
  MessageCircle, Plus, Trash2,
} from 'lucide-react';
import FloatingChat from './FloatingChat';

// ── Options ───────────────────────────────────────────────────────────────────
const SKILL_OPTIONS     = ['React', 'Node.js', 'Python', 'AWS', 'Figma', 'Agile', 'Docker', 'Kubernetes', 'TypeScript', 'SQL', 'TensorFlow', 'Go', 'UX Design', 'Jira'];
const INTEREST_OPTIONS  = ['Venture Capital', 'AI Ethics', 'SaaS Pricing', 'Remote Work', 'Blockchain', 'Cybersecurity', 'Open Source', 'Micro-SaaS', 'Leadership Psychology', 'Emerging Tech', 'Supply Chain', 'Regulatory Policy', 'M&A', 'Climate & ESG', 'APAC Markets', 'AI/ML', 'Commodities'];
const GOAL_OPTIONS      = [
  { id: 'leadership',   label: 'Ascending to Leadership' },
  { id: 'market',       label: 'Market Expansion'        },
  { id: 'optimization', label: 'Operational Efficiency'  },
];
const INDUSTRY_OPTIONS  = Object.entries(INDUSTRY_LABELS).map(([code, label]) => ({ code, label }));
const NOTIF_DEFAULTS    = {
  'Critical signals': true, 'Market alerts': true,
  'Task recommendations': true, 'Weekly briefing': true,
  'Supply chain updates': false, 'Regulatory changes': true,
};

// ── Sub-components ────────────────────────────────────────────────────────────
function EditableField({ label, value, onChange }) {
  const [editing, setEditing] = useState(false);
  const [draft,   setDraft]   = useState(value);
  useEffect(() => { setDraft(value); }, [value]);
  const save   = () => { onChange(draft); setEditing(false); };
  const cancel = () => { setDraft(value); setEditing(false); };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
      {editing ? (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input autoFocus value={draft} onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') cancel(); }}
            style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1.5px solid #3b82f6', outline: 'none', fontSize: '0.875rem', color: 'var(--text-primary)', background: 'white' }}
          />
          <button onClick={save}   style={{ width: '30px', height: '30px', borderRadius: '6px', background: '#eff6ff', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Check size={14} color="#3b82f6" /></button>
          <button onClick={cancel} style={{ width: '30px', height: '30px', borderRadius: '6px', background: '#fef2f2', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={14} color="#ef4444" /></button>
        </div>
      ) : (
        <div onClick={() => setEditing(true)}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1.5px solid var(--border-color)', background: '#f8fafc', cursor: 'pointer', fontSize: '0.875rem', color: 'var(--text-primary)', transition: 'border-color 0.15s' }}
          onMouseEnter={e => e.currentTarget.style.borderColor = '#3b82f6'}
          onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
        >
          {value || <span style={{ color: 'var(--text-muted)' }}>Click to edit…</span>}
          <Edit2 size={12} color="var(--text-muted)" />
        </div>
      )}
    </div>
  );
}

function TogglePill({ label, active, onToggle }) {
  return (
    <button onClick={onToggle} style={{
      padding: '0.375rem 0.875rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 600,
      border: active ? '1.5px solid #3b82f6' : '1.5px solid var(--border-color)',
      background: active ? '#eff6ff' : 'white', color: active ? '#3b82f6' : 'var(--text-secondary)',
      cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '5px',
    }}>
      {active && <Check size={11} />}{label}
    </button>
  );
}

function Section({ icon, title, children }) {
  return (
    <div className="card animate-fade-in" style={{ padding: '1.75rem 2rem', background: 'white' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {icon}
        </div>
        <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 0 }}>{title}</h2>
      </div>
      {children}
    </div>
  );
}

// Portrait Completeness Widget
function PortraitCompleteness({ profile }) {
  const { score, layers } = calcPortraitCompleteness(profile);
  const precisionLabel = score >= 70 ? 'High' : score >= 40 ? 'Medium' : 'Early';

  // Unified brand palette — blue throughout. Muted grey for empty/incomplete only.
  const BRAND   = '#3b82f6';
  const MUTED   = '#cbd5e1';

  return (
    <div className="card animate-fade-in" style={{ padding: '1.75rem 2rem', background: 'white' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Brain size={16} color={BRAND} />
        </div>
        <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 0 }}>Portrait Depth</h2>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 10px', borderRadius: '99px', background: '#eff6ff', color: BRAND }}>
            Insight Precision: {precisionLabel}
          </span>
          <span style={{ fontSize: '1.5rem', fontWeight: 800, color: BRAND }}>{score}%</span>
        </div>
      </div>

      {/* Overall bar */}
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{ height: '8px', background: '#eef2f7', borderRadius: '99px', overflow: 'hidden' }}>
          <div style={{ width: `${score}%`, height: '100%', background: 'linear-gradient(to right, #60a5fa, #3b82f6)', borderRadius: '99px', transition: 'width 0.6s ease' }} />
        </div>
        <p style={{ margin: '0.5rem 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          The richer your portrait, the more specific and accurate your insights become. Complete check-ins to improve precision faster.
        </p>
      </div>

      {/* Per-layer breakdown */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
        {Object.entries(layers).map(([name, { pct, complete }]) => (
          <div key={name}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '6px' }}>
                {complete
                  ? <Check size={11} color={BRAND} />
                  : <div style={{ width: '11px', height: '11px', borderRadius: '50%', border: '1.5px solid #e2e8f0' }} />
                }
                {name}
              </span>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: pct > 0 ? BRAND : '#94a3b8' }}>{pct}%</span>
            </div>
            <div style={{ height: '4px', background: '#eef2f7', borderRadius: '99px', overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: pct > 0 ? BRAND : MUTED, borderRadius: '99px', transition: 'width 0.4s ease' }} />
            </div>
          </div>
        ))}
      </div>

      {/* Portrait metadata */}
      <div style={{ display: 'flex', gap: '1.5rem', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
        <div>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>Version</div>
          <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)' }}>v{profile.portrait_version || 1}</div>
        </div>
        <div>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>Check-ins</div>
          <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)' }}>{profile.checkin_count || 0} completed</div>
        </div>
        <div>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>Last Updated</div>
          <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {profile.portrait_updated_at ? new Date(profile.portrait_updated_at).toLocaleDateString() : 'Today'}
          </div>
        </div>
      </div>
    </div>
  );
}

// Interest Graph Widget
function InterestGraph({ profile }) {
  const weighted = [...(profile.interests_graph || [])]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8);
  const maxWeight = weighted[0]?.weight || 1;
  const seeded    = profile.interests || [];

  if (!weighted.length && !seeded.length) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Interest Graph — Weighted by Engagement
      </div>
      {weighted.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {weighted.map(({ topic, weight }) => (
            <div key={topic}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 500 }}>{topic}</span>
                <span style={{ fontSize: '0.72rem', color: '#7c3aed', fontWeight: 700 }}>{'●'.repeat(Math.round((weight / maxWeight) * 5))}</span>
              </div>
              <div style={{ height: '4px', background: '#e2e8f0', borderRadius: '99px', overflow: 'hidden' }}>
                <div style={{ width: `${(weight / maxWeight) * 100}%`, height: '100%', background: 'linear-gradient(to right, #7c3aed, #3b82f6)', borderRadius: '99px' }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {seeded.map(i => (
            <span key={i} style={{ fontSize: '0.8rem', padding: '3px 10px', borderRadius: '99px', background: '#faf5ff', color: '#7c3aed', border: '1px solid #e9d5ff', fontWeight: 500 }}>{i}</span>
          ))}
        </div>
      )}
      {weighted.length > 0 && (
        <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          Weight increases each time you engage with related signals or insights.
        </p>
      )}
    </div>
  );
}

// Chip list — add/remove items
function ChipList({ items, onAdd, onRemove, placeholder = 'Add…' }) {
  const [draft, setDraft] = useState('');
  function handleAdd() {
    const t = draft.trim();
    if (t && !items.includes(t)) { onAdd(t); setDraft(''); }
  }
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '0.5rem' }}>
        {items.map(item => (
          <span key={item} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', padding: '3px 10px', borderRadius: '99px', background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', fontWeight: 500 }}>
            {item}
            <button onClick={() => onRemove(item)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', color: '#93c5fd' }}>
              <X size={11} />
            </button>
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '6px' }}>
        <input value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
          placeholder={placeholder}
          style={{ flex: 1, padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1.5px solid var(--border-color)', outline: 'none', fontSize: '0.82rem', background: '#f8fafc' }}
        />
        <button onClick={handleAdd} style={{ padding: '0.4rem 0.75rem', borderRadius: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', color: '#2563eb', fontWeight: 600 }}>
          <Plus size={12} /> Add
        </button>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function Profile() {
  const { user } = useAuth();
  const { profile: ctxProfile, updateProfile: saveToContext } = useUserProfile();

  // Layers 1–3 (editable)
  const [localName,      setLocalName]      = useState('');
  const [localRole,      setLocalRole]      = useState('');
  const [localCompany,   setLocalCompany]   = useState('');
  const [localRegion,    setLocalRegion]    = useState('');
  const [localIndustry,  setLocalIndustry]  = useState('');
  const [localSkills,    setLocalSkills]    = useState([]);
  const [localGoals,     setLocalGoals]     = useState([]);
  const [localInterests, setLocalInterests] = useState([]);

  // Layer 6 — Situational Awareness (editable)
  const [localActivity,   setLocalActivity]   = useState('');
  const [localChallenges, setLocalChallenges] = useState([]);

  const [notifications, setNotifications] = usePersistedState('jarvis_profile_notifs', NOTIF_DEFAULTS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setLocalName(ctxProfile.name);
    setLocalRole(ctxProfile.role);
    setLocalCompany(ctxProfile.company);
    setLocalRegion(ctxProfile.region);
    setLocalIndustry(ctxProfile.industry);
    setLocalSkills(ctxProfile.skills    || []);
    setLocalGoals(ctxProfile.goals      || []);
    setLocalInterests(ctxProfile.interests || []);
    setLocalActivity(ctxProfile.recent_activity || '');
    setLocalChallenges(ctxProfile.current_challenges || []);
  }, [ctxProfile]);

  const toggleSkill    = s  => setLocalSkills(p    => p.includes(s)  ? p.filter(x => x !== s)  : [...p, s]);
  const toggleGoal     = id => setLocalGoals(p     => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const toggleInterest = i  => setLocalInterests(p => p.includes(i)  ? p.filter(x => x !== i)  : [...p, i]);
  const toggleNotif    = k  => setNotifications(p  => ({ ...p, [k]: !p[k] }));

  const handleSave = async () => {
    await saveToContext({
      name:               localName,
      role:               localRole,
      company:            localCompany,
      region:             localRegion,
      industry:           localIndustry,
      skills:             localSkills,
      goals:              localGoals,
      interests:          localInterests,
      recent_activity:    localActivity,
      current_challenges: localChallenges,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const avatarUrl = `https://i.pravatar.cc/150?u=${user?.id || 'default'}`;

  return (
    <main className="main-content">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

        {/* Header */}
        <div className="animate-fade-in">
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: '#e2e8f0', overflow: 'hidden', flexShrink: 0, boxShadow: '0 0 0 3px #bae6fd' }}>
                <img src={avatarUrl} alt={localName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div>
                <h1 style={{ fontSize: '1.75rem', marginBottom: '0.2rem' }}>{localName || 'Your Portrait'}</h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.875rem', color: '#0284c7', fontWeight: 600 }}>{localRole || 'Set your role below'}</span>
                  {localCompany && <><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>·</span><span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{localCompany}</span></>}
                </div>
              </div>
            </div>
            <button onClick={handleSave} className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: '120px', justifyContent: 'center' }}>
              {saved ? <><Check size={14} /> Saved!</> : 'Save Changes'}
            </button>
          </div>
        </div>

        {/* ── Portrait Completeness ── */}
        <PortraitCompleteness profile={ctxProfile} />

        {/* ── Personal Info ── */}
        <Section icon={<User size={16} color="#3b82f6" />} title="Personal Information">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <EditableField label="Full Name"      value={localName}    onChange={setLocalName}    />
            <EditableField label="Role / Title"   value={localRole}    onChange={setLocalRole}    />
            <EditableField label="Company"        value={localCompany} onChange={setLocalCompany} />
            <EditableField label="Primary Region" value={localRegion}  onChange={setLocalRegion}  />
          </div>
        </Section>

        {/* ── Intelligence Profile (Layers 1–4) ── */}
        <Section icon={<Zap size={16} color="#3b82f6" />} title="Intelligence Profile">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.625rem' }}>Operating Industry</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {INDUSTRY_OPTIONS.map(({ code, label }) => (
                  <TogglePill key={code} label={label} active={localIndustry === code} onToggle={() => setLocalIndustry(code)} />
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.625rem' }}>Career Goals</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {GOAL_OPTIONS.map(({ id, label }) => (
                  <TogglePill key={id} label={label} active={localGoals.includes(id)} onToggle={() => toggleGoal(id)} />
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.625rem' }}>Stack & Skills</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {SKILL_OPTIONS.map(s => (
                  <TogglePill key={s} label={s} active={localSkills.includes(s)} onToggle={() => toggleSkill(s)} />
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.625rem' }}>Tracked Interests</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {INTEREST_OPTIONS.map(i => (
                  <TogglePill key={i} label={i} active={localInterests.includes(i)} onToggle={() => toggleInterest(i)} />
                ))}
              </div>
            </div>

            {/* Interest graph — read-only behavioral data */}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
              <InterestGraph profile={ctxProfile} />
            </div>
          </div>
        </Section>

        {/* ── Situational Awareness (Layer 6) ── */}
        <Section icon={<TrendingUp size={16} color="#3b82f6" />} title="Situational Awareness">
          <p style={{ margin: '0 0 1.25rem', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Updated automatically by check-ins. You can also edit directly — your next brief will reflect these changes.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Recent Activity</div>
              <textarea
                value={localActivity}
                onChange={e => setLocalActivity(e.target.value)}
                placeholder="What have you been working on lately?"
                rows={3}
                style={{ width: '100%', borderRadius: '10px', border: '1.5px solid var(--border-color)', padding: '0.75rem', fontSize: '0.875rem', resize: 'vertical', outline: 'none', fontFamily: 'inherit', lineHeight: 1.55, background: '#f8fafc', boxSizing: 'border-box' }}
                onFocus={e => e.target.style.borderColor = '#3b82f6'}
                onBlur={e  => e.target.style.borderColor = 'var(--border-color)'}
              />
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Current Challenges</div>
              <ChipList
                items={localChallenges}
                onAdd={t => setLocalChallenges(p => [...p, t])}
                onRemove={t => setLocalChallenges(p => p.filter(x => x !== t))}
                placeholder="Add a challenge…"
              />
            </div>

            {/* Learning activity — read-only display */}
            {ctxProfile.learning_activity?.length > 0 && (
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Recent Learning</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {ctxProfile.learning_activity.slice(-5).reverse().map((item, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: 'var(--text-secondary)', padding: '0.375rem 0', borderBottom: '1px solid var(--border-color)' }}>
                      <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#3b82f6', flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{item.topic}</span>
                      {item.date && <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>{item.date}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Section>

        {/* ── Check-in Stats (Layer 6 meta) ── */}
        <Section icon={<MessageCircle size={16} color="#3b82f6" />} title="Check-in History">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
            {[
              { label: 'Completed', value: ctxProfile.checkin_count || 0 },
              { label: 'Last check-in', value: ctxProfile.last_checkin_at ? new Date(ctxProfile.last_checkin_at).toLocaleDateString() : 'Never' },
              { label: 'Next due', value: ctxProfile.checkin_count === 0 ? '48h after onboarding' : (ctxProfile.checkin_count || 0) < 4 ? 'Every 48h' : 'Weekly' },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: '#f8fafc', borderRadius: '10px', padding: '1rem', border: '1px solid var(--border-color)', textAlign: 'center' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '2px' }}>{value}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
              </div>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Check-ins deepen your portrait — the more you complete, the more specific your insights become. Target: dismiss rate below 20% by Week 6.
          </p>
        </Section>

        {/* ── Notifications ── */}
        <Section icon={<Bell size={16} color="#3b82f6" />} title="Notification Preferences">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
            {Object.entries(notifications).map(([key, on], idx) => (
              <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.875rem 0', borderBottom: idx < Object.keys(notifications).length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-primary)', fontWeight: 500 }}>{key}</span>
                <div onClick={() => toggleNotif(key)} style={{ width: '40px', height: '22px', borderRadius: '99px', background: on ? '#3b82f6' : '#e5e7eb', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
                  <div style={{ position: 'absolute', top: '3px', left: on ? '21px' : '3px', width: '16px', height: '16px', borderRadius: '50%', background: 'white', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.2s' }} />
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* ── Security ── */}
        <Section icon={<Shield size={16} color="#3b82f6" />} title="Security & Privacy">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[
              { label: 'Change Password',           desc: 'Update your account password'       },
              { label: 'Two-Factor Authentication', desc: 'Add an extra layer of security'     },
              { label: 'Active Sessions',           desc: 'View and revoke active sessions'    },
              { label: 'Data Export',               desc: 'Download your full portrait data'   },
            ].map(item => (
              <div key={item.label}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.875rem 1rem', background: '#f8fafc', borderRadius: '10px', border: '1px solid var(--border-color)', cursor: 'pointer' }}
                onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'}
                onMouseLeave={e => e.currentTarget.style.background = '#f8fafc'}
              >
                <div>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.15rem' }}>{item.label}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{item.desc}</div>
                </div>
                <ChevronRight size={14} color="var(--text-muted)" />
              </div>
            ))}
          </div>
        </Section>

      </div>
      <FloatingChat pageContext="My Portrait — profile and portrait depth management" />
    </main>
  );
}
