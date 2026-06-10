'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function AccountForgotPasswordPage() {
  const router = useRouter();
  const { resetPassword, loading: authLoading, isMockMode } = useAuth();
  
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg('Email address is required.');
      return;
    }

    // Gmail restriction check (exempt admin credentials)
    if (cleanEmail !== 'admin@conciousfinds.com' && !cleanEmail.endsWith('@gmail.com')) {
      setErrorMsg('Please enter a valid Gmail address (ending in @gmail.com).');
      return;
    }

    setIsLoading(true);
    try {
      await resetPassword(cleanEmail);
      setSuccessMsg('A password reset link has been sent to your email address!');
      setEmail('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send password reset email. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(255,244,225,0.96),_rgba(245,240,230,0.9)_45%,_#f5efe6_100%)] flex items-center justify-center text-black font-semibold">
        <div className="text-center space-y-4">
          <svg className="animate-spin h-10 w-10 text-black mx-auto" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="text-sm tracking-wider uppercase font-bold text-stone-600">Verifying session...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(255,244,225,0.96),_rgba(245,240,230,0.9)_45%,_#f5efe6_100%)] px-4 py-10 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="mx-auto w-full max-w-lg rounded-3xl border border-black/20 bg-white dark:bg-white text-black dark:text-black p-6 shadow-[0_24px_80px_rgba(0,0,0,0.08)] backdrop-blur md:p-8">
        
        {/* Header */}
        <div className="text-center mb-8">
          <a href="/" className="text-3xl font-extrabold font-serif tracking-[0.2em] text-black dark:text-black uppercase">
            CONCIOUS FINDS
          </a>
          <p className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-stone-500">Reset Password</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-black dark:text-black">Recover your storefront account</h1>
          
          {isMockMode && (
            <div className="mt-3 text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-3 max-w-sm mx-auto font-sans leading-relaxed">
              <strong>Offline Mode Enabled:</strong> Simulates email dispatch and alerts the generated link.
            </div>
          )}
        </div>

        {/* Notifications */}
        {errorMsg && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 font-semibold flex items-center gap-2">
            <span className="text-lg">⚠️</span>
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 font-semibold flex items-center gap-2">
            <span className="text-lg">✓</span>
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleResetSubmit} className="space-y-5">
          
          {/* Email input field */}
          <label className="block space-y-2 text-sm text-black dark:text-black font-semibold">
            <span>Gmail Address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="username@gmail.com"
              className="w-full rounded-2xl border border-stone-400 dark:border-stone-400 bg-white dark:bg-white text-black dark:text-black placeholder-stone-400 dark:placeholder-stone-400 px-4 py-3 outline-none transition-colors focus:border-black focus:dark:border-black"
            />
          </label>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center rounded-full bg-black dark:bg-black px-5 py-3.5 text-base font-semibold text-white dark:text-white transition-colors hover:bg-stone-850 dark:hover:bg-stone-850 disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Sending reset link...
              </span>
            ) : (
              'Send Reset Link'
            )}
          </button>
        </form>

        {/* Redirect */}
        <div className="mt-8 text-center text-sm font-semibold text-stone-600">
          <span>Remembered your password? </span>
          <a href="/account/login" className="text-black hover:underline font-bold">
            Sign in
          </a>
        </div>
      </div>
    </main>
  );
}
