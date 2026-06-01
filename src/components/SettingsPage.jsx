import React, { useState } from 'react';
import { usePersistedState } from '../hooks/usePersistedState';
import {
  Bell, Shield, Palette, Database, User,
  Check, ChevronRight, Zap, Wifi, WifiOff,
  Sun, Moon, Eye, EyeOff, Download, Trash2,
  Smartphone, Monitor, AlertTriangle,
} from 'lucide-react';
import FloatingChat from './FloatingChat';

// ─── Toggle Switch ────────────────────────────────────────────────────────────
function Toggle({ on, onChange }) {
  return (
    <div
      onClick={() => onChange(!on)}
      style={{
        width: '40px', height: '22px', borderRadius: '99px', flexShrink: 0,
        background: on ? '#111827' : '#d1d5db',
        cursor: 'pointer', position: 'relative',
        transition: 'background 0.2s ease',
      }}
    >
      <div style={{
        position: 'absolute', top: '3px',
        left: on ? '21px' : '3px',
        width: '16px', height: '16px',
        borderRadius: '50%', background: 'white',
        boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        transition: 'left 0.2s ease',
      }} />
    </div>
  );
}

// ─── Section wrapper ──────────────────────────────────────────────────────────
function Section({ icon, title, children }) {
  return (
    <div style={{ background: 'white', borderRadius: '16px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
      <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ color: '#3b82f6' }}>{icon}</span>
        <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>{title}</span>
      </div>
      <div style={{ padding: '0.5rem 0' }}>{children}</div>
    </div>
  );
}

// ─── Row: toggle ──────────────────────────────────────────────────────────────
function ToggleRow({ label, description, on, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.5rem', gap: '1.5rem' }}>
      <div>
        <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>{label}</div>
        {description && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{description}</div>}
      </div>
      <Toggle on={on} onChange={onChange} />
    </div>
  );
}

// ─── Row: action ─────────────────────────────────────────────────────────────
function ActionRow({ label, description, buttonLabel, buttonStyle = 'default', onClick, icon }) {
  const btnColors = {
    default: { bg: '#f3f4f6', color: '#111827', border: '1px solid var(--border-color)' },
    danger:  { bg: '#fef2f2', color: '#ef4444', border: '1px solid #fecaca' },
    primary: { bg: '#111827', color: 'white',   border: 'none' },
  };
  const s = btnColors[buttonStyle];
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.5rem', gap: '1.5rem' }}>
      <div>
        <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>{label}</div>
        {description && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{description}</div>}
      </div>
      <button
        onClick={onClick}
        style={{ padding: '0.4rem 1rem', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0, ...s }}
      >
        {icon}{buttonLabel}
      </button>
    </div>
  );
}

// ─── Divider ─────────────────────────────────────────────────────────────────
const Divider = () => <div style={{ height: '1px', background: 'var(--border-color)', margin: '0 1.5rem' }} />;

// ─── Data source row ─────────────────────────────────────────────────────────
function SourceRow({ name, type, status, onToggle }) {
  const isConnected = status === 'connected';
  const isPending   = status === 'pending';
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.5rem', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: isConnected ? '#f0fdf4' : '#f8fafc', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {isConnected ? <Wifi size={14} color="#10b981" /> : <WifiOff size={14} color="#9ca3af" />}
        </div>
        <div>
          <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '1px' }}>{name}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{type}</div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{
          fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
          color: isConnected ? '#10b981' : isPending ? '#f59e0b' : '#9ca3af',
          background: isConnected ? '#f0fdf4' : isPending ? '#fffbeb' : '#f3f4f6',
          padding: '2px 8px', borderRadius: '99px',
        }}>
          {status}
        </span>
        <button
          onClick={onToggle}
          style={{ padding: '0.35rem 0.875rem', borderRadius: '7px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border-color)', background: isConnected ? '#fef2f2' : '#111827', color: isConnected ? '#ef4444' : 'white' }}
        >
          {isConnected ? 'Disconnect' : 'Connect'}
        </button>
      </div>
    </div>
  );
}

// ─── Session row ─────────────────────────────────────────────────────────────
function SessionRow({ device, location, lastActive, current, onRevoke }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.5rem', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f8fafc', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {device.includes('Mobile') ? <Smartphone size={14} color="#6b7280" /> : <Monitor size={14} color="#6b7280" />}
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>{device}</span>
            {current && <span style={{ fontSize: '0.65rem', fontWeight: 700, background: '#f0fdf4', color: '#10b981', padding: '1px 6px', borderRadius: '99px' }}>Current</span>}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{location} · {lastActive}</div>
        </div>
      </div>
      {!current && (
        <button onClick={onRevoke} style={{ padding: '0.35rem 0.875rem', borderRadius: '7px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', border: '1px solid #fecaca', background: '#fef2f2', color: '#ef4444' }}>
          Revoke
        </button>
      )}
    </div>
  );
}

// ─── Appearance option ────────────────────────────────────────────────────────
function AppearanceOption({ label, description, icon, selected, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{ flex: 1, padding: '1rem', borderRadius: '10px', border: `2px solid ${selected ? '#111827' : 'var(--border-color)'}`, cursor: 'pointer', background: selected ? '#f8fafc' : 'white', transition: 'all 0.15s ease', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center', textAlign: 'center' }}
    >
      <span style={{ color: selected ? '#111827' : '#9ca3af' }}>{icon}</span>
      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: selected ? '#111827' : 'var(--text-secondary)' }}>{label}</span>
      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{description}</span>
      {selected && (
        <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#111827', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: '2px' }}>
          <Check size={9} color="white" strokeWidth={3} />
        </span>
      )}
    </div>
  );
}

// ─── Main Settings Component ─────────────────────────────────────────────────
export default function SettingsPage() {
  // Notification prefs
  const [notifs, setNotifs] = usePersistedState('jarvis_settings_notifs', {
    criticalSignals:    true,
    marketAlerts:       true,
    taskRecommendations:true,
    weeklyBriefing:     true,
    supplyChainUpdates: false,
    regulatoryChanges:  true,
    followingActivity:  true,
    learningReminders:  false,
  });

  // Appearance
  const [theme, setTheme]             = usePersistedState('jarvis_settings_theme', 'light');
  const [density, setDensity]         = usePersistedState('jarvis_settings_density', 'comfortable');
  const [sidebarDefault, setSidebarDefault] = usePersistedState('jarvis_settings_sidebar', true);

  // Security
  const [twoFa, setTwoFa]     = usePersistedState('jarvis_settings_2fa', false);
  const [sessions, setSessions] = usePersistedState('jarvis_settings_sessions', [
    { id: 1, device: 'Chrome — Windows', location: 'London, UK', lastActive: 'Active now', current: true },
    { id: 2, device: 'Mobile Safari — iPhone', location: 'London, UK', lastActive: '2 hours ago', current: false },
    { id: 3, device: 'Firefox — MacOS', location: 'New York, US', lastActive: '4 days ago', current: false },
  ]);

  // Integrations
  const [sources, setSources] = usePersistedState('jarvis_settings_sources', [
    { id: 1, name: 'Bloomberg Terminal', type: 'Financial Data',        status: 'connected' },
    { id: 2, name: 'Reuters News Feed',  type: 'News & Intelligence',   status: 'connected' },
    { id: 3, name: 'Refinitiv Eikon',    type: 'Market Analytics',      status: 'pending'   },
    { id: 4, name: 'GDELT Project',      type: 'Global Events Database', status: 'disconnected' },
    { id: 5, name: 'World Bank API',     type: 'Economic Indicators',   status: 'disconnected' },
  ]);

  const setNotif = (key, val) => setNotifs(p => ({ ...p, [key]: val }));
  const toggleSource = (id) => setSources(p => p.map(s =>
    s.id === id ? { ...s, status: s.status === 'connected' ? 'disconnected' : 'connected' } : s
  ));
  const revokeSession = (id) => setSessions(p => p.filter(s => s.id !== id));

  const [saved, setSaved] = useState(false);
  const handleSave = () => { setSaved(true); setTimeout(() => setSaved(false), 2000); };

  return (
    <main className="main-content">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '720px' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ fontSize: '1.875rem', fontWeight: 800, marginBottom: '0.375rem' }}>Settings</h1>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0 }}>
              Manage your preferences, integrations, and account security.
            </p>
          </div>
          <button
            onClick={handleSave}
            style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', background: saved ? '#10b981' : '#111827', color: 'white', border: 'none', fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', transition: 'background 0.2s', flexShrink: 0 }}
          >
            {saved ? <><Check size={14} /> Saved</> : 'Save Changes'}
          </button>
        </div>

        {/* ── Notifications ─────────────────────────────────────────────── */}
        <Section icon={<Bell size={17} />} title="Notifications">
          <ToggleRow label="Critical Signals" description="High-urgency intelligence alerts requiring immediate action" on={notifs.criticalSignals} onChange={v => setNotif('criticalSignals', v)} />
          <Divider />
          <ToggleRow label="Market Alerts" description="Real-time price movements and market events" on={notifs.marketAlerts} onChange={v => setNotif('marketAlerts', v)} />
          <Divider />
          <ToggleRow label="Task Recommendations" description="AI-generated action items from new signals" on={notifs.taskRecommendations} onChange={v => setNotif('taskRecommendations', v)} />
          <Divider />
          <ToggleRow label="Following Activity" description="Updates from profiles you're tracking" on={notifs.followingActivity} onChange={v => setNotif('followingActivity', v)} />
          <Divider />
          <ToggleRow label="Regulatory Changes" description="Policy and compliance updates relevant to your sectors" on={notifs.regulatoryChanges} onChange={v => setNotif('regulatoryChanges', v)} />
          <Divider />
          <ToggleRow label="Supply Chain Updates" description="Logistics signals and supply disruption alerts" on={notifs.supplyChainUpdates} onChange={v => setNotif('supplyChainUpdates', v)} />
          <Divider />
          <ToggleRow label="Weekly Briefing" description="Sunday summary of the week's top intelligence signals" on={notifs.weeklyBriefing} onChange={v => setNotif('weeklyBriefing', v)} />
          <Divider />
          <ToggleRow label="Learning Reminders" description="Course progress nudges and assessment prompts" on={notifs.learningReminders} onChange={v => setNotif('learningReminders', v)} />
        </Section>

        {/* ── Appearance ────────────────────────────────────────────────── */}
        <Section icon={<Palette size={17} />} title="Appearance">
          <div style={{ padding: '1rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Theme */}
            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>Theme</div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <AppearanceOption label="Light" description="Default light interface" icon={<Sun size={20} />} selected={theme === 'light'} onClick={() => setTheme('light')} />
                <AppearanceOption label="Dark" description="Easy on the eyes" icon={<Moon size={20} />} selected={theme === 'dark'} onClick={() => setTheme('dark')} />
              </div>
            </div>
            <Divider />
            {/* Density */}
            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>Information Density</div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <AppearanceOption label="Comfortable" description="More spacing and breathing room" icon={<Eye size={20} />} selected={density === 'comfortable'} onClick={() => setDensity('comfortable')} />
                <AppearanceOption label="Compact" description="More content per screen" icon={<EyeOff size={20} />} selected={density === 'compact'} onClick={() => setDensity('compact')} />
              </div>
            </div>
            <Divider />
            {/* Sidebar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>Sidebar expanded by default</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Show full sidebar labels on load</div>
              </div>
              <Toggle on={sidebarDefault} onChange={setSidebarDefault} />
            </div>
          </div>
        </Section>

        {/* ── Security & Privacy ────────────────────────────────────────── */}
        <Section icon={<Shield size={17} />} title="Security & Privacy">
          <ActionRow
            label="Change Password"
            description="Last changed 3 months ago"
            buttonLabel="Update"
            onClick={() => {}}
          />
          <Divider />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.5rem', gap: '1.5rem' }}>
            <div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>Two-Factor Authentication</div>
              <div style={{ fontSize: '0.78rem', color: twoFa ? '#10b981' : 'var(--text-muted)' }}>{twoFa ? '✓ Enabled — your account is protected' : 'Not enabled — recommended for security'}</div>
            </div>
            <Toggle on={twoFa} onChange={setTwoFa} />
          </div>
          <Divider />
          <div style={{ padding: '0.875rem 1.5rem' }}>
            <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.75rem' }}>Active Sessions</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
              {sessions.map((s, i) => (
                <React.Fragment key={s.id}>
                  {i > 0 && <div style={{ height: '1px', background: 'var(--border-color)', margin: '0' }} />}
                  <SessionRow {...s} onRevoke={() => revokeSession(s.id)} />
                </React.Fragment>
              ))}
            </div>
          </div>
          <Divider />
          <div style={{ padding: '0.875rem 1.5rem', background: '#f8fafc' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.375rem' }}>
              <Zap size={12} color="#3b82f6" />
              <span style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#3b82f6' }}>Privacy by Design</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>
              Your 8-layer context vector is encrypted end-to-end and never leaves this system. Intelligence signals are processed locally and not shared with third parties.
            </p>
          </div>
        </Section>

        {/* ── Data Integrations ─────────────────────────────────────────── */}
        <Section icon={<Database size={17} />} title="Data Integrations">
          {sources.map((s, i) => (
            <React.Fragment key={s.id}>
              {i > 0 && <Divider />}
              <SourceRow {...s} onToggle={() => toggleSource(s.id)} />
            </React.Fragment>
          ))}
          <Divider />
          <div style={{ padding: '0.875rem 1.5rem' }}>
            <button style={{ padding: '0.4rem 1rem', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', border: '1.5px dashed var(--border-color)', background: 'transparent', color: 'var(--text-muted)', width: '100%' }}>
              + Add Custom Data Source
            </button>
          </div>
        </Section>

        {/* ── Account ───────────────────────────────────────────────────── */}
        <Section icon={<User size={17} />} title="Account">
          <div style={{ padding: '0.875rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>Plan</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Jarvis Intelligence — Pro tier</div>
            </div>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, background: '#f0f9ff', color: '#0284c7', padding: '3px 10px', borderRadius: '99px', border: '1px solid #bae6fd' }}>PRO</span>
          </div>
          <Divider />
          <ActionRow
            label="Export Your Data"
            description="Download a full copy of your intelligence profile and history"
            buttonLabel="Export"
            icon={<Download size={12} />}
            onClick={() => {}}
          />
          <Divider />
          <div style={{ padding: '1rem 1.5rem', background: '#fffbeb', borderTop: '1px solid #fef3c7' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.5rem' }}>
              <AlertTriangle size={13} color="#f59e0b" />
              <span style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#f59e0b' }}>Danger Zone</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
              <div style={{ fontSize: '0.8rem', color: '#92400e', lineHeight: 1.5 }}>
                Permanently delete your account, all intelligence data, and connected integrations. This cannot be undone.
              </div>
              <button style={{ padding: '0.4rem 1rem', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', border: '1px solid #fecaca', background: '#fef2f2', color: '#ef4444', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Trash2 size={12} /> Delete Account
              </button>
            </div>
          </div>
        </Section>

      </div>
      <FloatingChat pageContext="Settings" />
    </main>
  );
}
