/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import type { DemoUserSession } from './types/study.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { LoginModal } from './components/LoginModal.tsx';
import { TeacherDashboard } from './components/TeacherDashboard.tsx';
import { StudentDashboard } from './components/StudentDashboard.tsx';

const SESSION_STORAGE_KEY = 'vyuha_ai_demo_session_v1';
const THEME_STORAGE_KEY = 'vyuha_ai_theme_mode_v1';

interface ToastNotification {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [session, setSession] = useState<DemoUserSession | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as DemoUserSession;
      if (parsed && (parsed.role === 'teacher' || parsed.role === 'student') && parsed.email) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });

  const [viewMode, setViewMode] = useState<'landing' | 'login' | 'dashboard'>(() =>
    session ? 'dashboard' : 'landing'
  );
  const [loginInitialRole, setLoginInitialRole] = useState<'teacher' | 'student'>('teacher');
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const handleOpenLogin = (role: 'teacher' | 'student' = 'teacher') => {
    setLoginInitialRole(role);
    setViewMode('login');
  };

  const handleLoginSuccess = (newSession: DemoUserSession) => {
    setSession(newSession);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    } catch {
      // ignore storage errors
    }
    setViewMode('dashboard');
    notify(
      'success',
      `Signed in as ${newSession.name} (${newSession.role.toUpperCase()} Workspace).`
    );
  };

  const handleLogout = () => {
    setSession(null);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setViewMode('landing');
    notify('info', 'You have signed out of your demo session.');
  };

  return (
    <div className="min-h-screen relative">
      {/* Global Toast Notification Stack */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-md w-full pointer-events-none px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start justify-between gap-3 p-3.5 rounded-xl border shadow-md text-xs transition-all ${
              t.type === 'success'
                ? 'bg-white dark:bg-slate-900 border-emerald-500/60 text-slate-900 dark:text-white'
                : t.type === 'error'
                ? 'bg-white dark:bg-slate-900 border-rose-500/60 text-slate-900 dark:text-white'
                : 'bg-white dark:bg-slate-900 border-indigo-500/60 text-slate-900 dark:text-white'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {t.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : t.type === 'error' ? (
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Route Guarding */}
      {viewMode === 'login' && (
        <LoginModal
          initialRole={loginInitialRole}
          onClose={() => setViewMode(session ? 'dashboard' : 'landing')}
          onSuccess={handleLoginSuccess}
        />
      )}

      {viewMode === 'dashboard' && session ? (
        session.role === 'teacher' ? (
          <TeacherDashboard
            session={session}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onLogout={handleLogout}
            notify={notify}
          />
        ) : (
          <StudentDashboard
            session={session}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onLogout={handleLogout}
            notify={notify}
          />
        )
      ) : (
        viewMode !== 'login' && (
          <LandingPage
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onOpenLogin={handleOpenLogin}
          />
        )
      )}
    </div>
  );
}
