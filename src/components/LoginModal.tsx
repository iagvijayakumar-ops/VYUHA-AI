import React, { useState, useEffect } from 'react';
import { ArrowLeft, GraduationCap, KeyRound, Lock, ShieldAlert, UserCheck } from 'lucide-react';
import type { DemoUserSession } from '../types/study.ts';

interface LoginModalProps {
  initialRole?: 'teacher' | 'student';
  onClose: () => void;
  onSuccess: (session: DemoUserSession) => void;
}

const DEMO_ACCOUNTS = {
  teacher: {
    email: 'teacher@vyuha.ai',
    password: 'Teacher@123',
    name: 'Dr. Kavita Menon',
    department: 'Department of Computer Science & Engineering',
  },
  student: {
    email: 'student@vyuha.ai',
    password: 'Student@123',
    name: 'Aarav Sharma',
    department: 'B.Tech Computer Science · Semester 5',
  },
};

export const LoginModal: React.FC<LoginModalProps> = ({
  initialRole = 'teacher',
  onClose,
  onSuccess,
}) => {
  const [selectedRole, setSelectedRole] = useState<'teacher' | 'student'>(initialRole);
  const [email, setEmail] = useState(DEMO_ACCOUNTS[initialRole].email);
  const [password, setPassword] = useState(DEMO_ACCOUNTS[initialRole].password);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedRole(initialRole);
    setEmail(DEMO_ACCOUNTS[initialRole].email);
    setPassword(DEMO_ACCOUNTS[initialRole].password);
    setError(null);
  }, [initialRole]);

  const handleRoleSwitch = (role: 'teacher' | 'student') => {
    setSelectedRole(role);
    setEmail(DEMO_ACCOUNTS[role].email);
    setPassword(DEMO_ACCOUNTS[role].password);
    setError(null);
  };

  const handleFillCredentials = (role: 'teacher' | 'student') => {
    setSelectedRole(role);
    setEmail(DEMO_ACCOUNTS[role].email);
    setPassword(DEMO_ACCOUNTS[role].password);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();

    if (!trimmedEmail || !trimmedPassword) {
      setError('Please enter both your email address and password.');
      return;
    }

    const expected = DEMO_ACCOUNTS[selectedRole];
    const otherRole = selectedRole === 'teacher' ? 'student' : 'teacher';
    const otherAccount = DEMO_ACCOUNTS[otherRole];

    if (trimmedEmail === otherAccount.email.toLowerCase()) {
      setError(
        `Role mismatch: "${trimmedEmail}" is a ${otherRole.toUpperCase()} demo account, but you selected "Continue as ${
          selectedRole === 'teacher' ? 'Teacher' : 'Student'
        }". Please switch the role selector above or use ${expected.email}.`
      );
      return;
    }

    if (trimmedEmail !== expected.email.toLowerCase() || trimmedPassword !== expected.password) {
      setError(
        `Invalid credentials for ${
          selectedRole === 'teacher' ? 'Teacher' : 'Student'
        } login. Use ${expected.email} / ${expected.password}.`
      );
      return;
    }

    onSuccess({
      role: selectedRole,
      email: expected.email,
      name: expected.name,
      department: expected.department,
      loggedInAt: new Date().toISOString(),
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex flex-col justify-center py-12 px-6">
      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to VYUHA-AI Home</span>
        </button>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-sm p-8">
          <div className="mb-6">
            <div className="font-display text-xl font-bold text-slate-900 dark:text-white mb-1">
              Sign in to VYUHA-AI
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select your workspace role to access the Faculty or Student environment.
            </p>
          </div>

          {/* Role Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => handleRoleSwitch('teacher')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                selectedRole === 'teacher'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Continue as Teacher</span>
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch('student')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                selectedRole === 'student'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Continue as Student</span>
            </button>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Academic Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={DEMO_ACCOUNTS[selectedRole].email}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>
                {selectedRole === 'teacher'
                  ? 'Sign In to Teacher Dashboard'
                  : 'Sign In to Student Dashboard'}
              </span>
            </button>
          </form>

          {/* Demo Credentials Reference Card */}
          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
              <KeyRound className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Demo Authentication Credentials (Click to auto-fill)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <button
                type="button"
                onClick={() => handleFillCredentials('teacher')}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  selectedRole === 'teacher'
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="font-semibold text-slate-900 dark:text-white mb-1">
                  Teacher Account
                </div>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  Email: teacher@vyuha.ai
                </div>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  Pass: Teacher@123
                </div>
                <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 mt-1">
                  Review PIN: teacher2026
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleFillCredentials('student')}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  selectedRole === 'student'
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="font-semibold text-slate-900 dark:text-white mb-1">
                  Student Account
                </div>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  Email: student@vyuha.ai
                </div>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  Pass: Student@123
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Approved modules only
                </div>
              </button>
            </div>

            <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Note: This is a structured role-based demo authentication system for product
              walkthroughs and academic evaluation. It persists your active role session locally and
              enforces role-specific dashboard routing.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
