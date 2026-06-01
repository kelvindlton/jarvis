import React, { useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { TasksProvider } from './context/TasksContext';
import { UserProfileProvider, useUserProfile } from './context/UserProfileContext';
import { analyzeOnboarding } from './services/onboardingAnalysis';
import AuthPage from './pages/AuthPage';
import Sidebar from './components/Sidebar';
import MainArea from './components/MainArea';
import RightSidebar from './components/RightSidebar';
import Onboarding from './components/Onboarding';
import IndustrySignals from './components/IndustrySignals';
import MarketPulse from './components/MarketPulse';
import Tasks from './components/Tasks';
import Profile from './components/Profile';
import SettingsPage from './components/SettingsPage';
import Following from './components/Following';
import LearningHub from './components/LearningHub';
import Notifications from './components/Notifications';

function Spinner() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f0f4f8', fontFamily: 'Inter, system-ui, sans-serif',
    }}>
      <div style={{
        width: '40px', height: '40px', borderRadius: '50%',
        border: '3px solid #e2e8f0', borderTopColor: '#3b82f6',
        animation: 'spin 0.7s linear infinite',
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function AppLayout() {
  const location = useLocation();
  return (
    <div className="app-container">
      <Sidebar />
      <Routes>
        <Route path="/" element={<MainArea />} />
        <Route path="/market-pulse" element={<MarketPulse />} />
        <Route path="/industry-signals" element={<IndustrySignals />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/following" element={<Following />} />
        <Route path="/learning" element={<LearningHub />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {location.pathname === '/' && <RightSidebar />}
    </div>
  );
}

/**
 * Decides between Onboarding and the app based on the user's *persisted profile*.
 * Source of truth is the DB (profile.role / profile.industry) — not localStorage —
 * so a returning user is never sent back through onboarding on refresh.
 */
function OnboardingGate() {
  const { user } = useAuth();
  const { profile, loading, updateProfile, saveAiProfile } = useUserProfile();
  const [justCompleted, setJustCompleted] = useState(false);

  if (loading) return <Spinner />;

  const hasOnboarded = !!(profile.role || profile.industry) || justCompleted;

  if (!hasOnboarded) {
    return (
      <Onboarding
        onComplete={async (formData) => {
          if (user && formData) {
            const name = user.user_metadata?.name || formData.name || '';
            // Persist profile through context (updates in-memory state + DB)
            await updateProfile({
              name,
              role:      formData.role      || '',
              industry:  formData.industry  || '',
              skills:    formData.skills    || [],
              goals:     formData.goals     || [],
              interests: formData.interests || [],
              context:   formData.context   || '',
            });

            // Generate + persist AI analysis (non-blocking for the gate flip)
            analyzeOnboarding({ ...formData, name }).then(analysis => {
              if (analysis) saveAiProfile(analysis);
            });
          }
          setJustCompleted(true);
        }}
      />
    );
  }

  return <AppLayout />;
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <Spinner />;
  if (!user)   return <AuthPage />;

  return (
    <UserProfileProvider>
      <TasksProvider>
        <OnboardingGate />
      </TasksProvider>
    </UserProfileProvider>
  );
}
