'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function AccountRegisterPage() {
  const router = useRouter();
  const { user, loading: authLoading, signUp, signInWithGoogle, isMockMode } = useAuth();
  
  // State variables
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Check if already authenticated, redirect to /account
  useEffect(() => {
    if (!authLoading && user) {
      router.push('/account');
    }
  }, [user, authLoading, router]);

  // Password Strength Calculator
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, label: 'None', color: 'bg-stone-200 w-0' };
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^a-zA-Z0-9]/.test(pass)) score++;

    if (score <= 1) return { score, label: 'Weak', color: 'bg-red-500 w-1/4' };
    if (score === 2) return { score, label: 'Fair', color: 'bg-amber-500 w-1/2' };
    if (score === 3) return { score, label: 'Good', color: 'bg-blue-500 w-3/4' };
    return { score, label: 'Strong', color: 'bg-emerald-500 w-full' };
  };

  const passwordStrength = getPasswordStrength(password);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    
    // Validations
    if (!name.trim()) {
      setErrorMsg('Full Name is required.');
      return;
    }
    if (!cleanEmail) {
      setErrorMsg('Email Address is required.');
      return;
    }
    if (!cleanEmail.endsWith('@gmail.com')) {
      setErrorMsg('Please use an authentic Gmail address (ending in @gmail.com) to create an account.');
      return;
    }
    if (cleanEmail === 'admin@conciousfinds.com') {
      setErrorMsg('This email address is reserved for admin.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!acceptTerms) {
      setErrorMsg('You must accept the Terms and Conditions to register.');
      return;
    }

    setIsLoading(true);
    try {
      await signUp(cleanEmail, password, name.trim());
      setSuccessMsg('Account created successfully!');
      setTimeout(() => {
        router.push('/account');
      }, 500);
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsGoogleLoading(true);
    try {
      await signInWithGoogle();
      if (isMockMode) {
        setSuccessMsg('Google registration successful!');
        setTimeout(() => {
          router.push('/account');
        }, 500);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Google registration failed.');
    } finally {
      setIsGoogleLoading(false);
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
          <p className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-stone-500">Create Profile</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-black dark:text-black">Set up your storefront account</h1>
          
          {isMockMode && (
            <div className="mt-3 text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-3 max-w-sm mx-auto font-sans leading-relaxed">
              <strong>Offline Mode Enabled:</strong> Registers your profile instantly to local database storage.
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
        <form onSubmit={handleRegister} className="space-y-4">
          
          {/* Full Name */}
          <label className="block space-y-1 text-sm text-black dark:text-black font-semibold">
            <span>Full Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-2xl border border-stone-400 dark:border-stone-400 bg-white dark:bg-white text-black dark:text-black placeholder-stone-400 dark:placeholder-stone-400 px-4 py-3 outline-none transition-colors focus:border-black focus:dark:border-black"
            />
          </label>

          {/* Email Address */}
          <label className="block space-y-1 text-sm text-black dark:text-black font-semibold">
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

          {/* Password */}
          <label className="block space-y-1 text-sm text-black dark:text-black font-semibold">
            <span>Password</span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-2xl border border-stone-400 dark:border-stone-400 bg-white dark:bg-white text-black dark:text-black placeholder-stone-400 dark:placeholder-stone-400 px-4 py-3 pr-12 outline-none transition-colors focus:border-black focus:dark:border-black"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-500 hover:text-black focus:outline-none cursor-pointer"
              >
                {showPassword ? (
                  <span className="text-xs font-bold uppercase tracking-wider">Hide</span>
                ) : (
                  <span className="text-xs font-bold uppercase tracking-wider">Show</span>
                )}
              </button>
            </div>
          </label>

          {/* Password Strength Indicator */}
          {password && (
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between items-center text-xs font-bold">
                <span className="text-stone-500">Password Strength:</span>
                <span className={
                  passwordStrength.label === 'Strong' ? 'text-emerald-600' :
                  passwordStrength.label === 'Good' ? 'text-blue-600' :
                  passwordStrength.label === 'Fair' ? 'text-amber-600' : 'text-red-600'
                }>{passwordStrength.label}</span>
              </div>
              <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                <div className={`h-full transition-all duration-300 ${passwordStrength.color}`} />
              </div>
              <p className="text-[10px] text-stone-500 leading-tight">
                Include uppercase/lowercase letters, numbers, and special symbols for a strong rating.
              </p>
            </div>
          )}

          {/* Confirm Password */}
          <label className="block space-y-1 text-sm text-black dark:text-black font-semibold">
            <span>Confirm Password</span>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm Password"
              className="w-full rounded-2xl border border-stone-400 dark:border-stone-400 bg-white dark:bg-white text-black dark:text-black placeholder-stone-400 dark:placeholder-stone-400 px-4 py-3 outline-none transition-colors focus:border-black focus:dark:border-black"
            />
          </label>

          {/* Terms & Conditions Checkbox */}
          <label className="flex items-start gap-2.5 pt-2 text-sm text-black dark:text-black font-semibold cursor-pointer">
            <input
              type="checkbox"
              required
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="h-4 w-4 mt-0.5 rounded border-stone-400 accent-black cursor-pointer"
            />
            <span className="leading-tight">
              I agree to the <span className="underline hover:text-stone-700 cursor-pointer">Terms and Conditions</span> and <span className="underline hover:text-stone-700 cursor-pointer">Privacy Policy</span>.
            </span>
          </label>

          {/* Signup Button */}
          <button
            type="submit"
            disabled={isLoading || isGoogleLoading}
            className="w-full inline-flex items-center justify-center rounded-full bg-black dark:bg-black px-5 py-3.5 text-base font-semibold text-white dark:text-white transition-colors hover:bg-stone-850 dark:hover:bg-stone-850 disabled:opacity-50 cursor-pointer mt-2"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Creating account...
              </span>
            ) : (
              'Create Profile'
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="relative my-6 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-stone-300"></div>
          </div>
          <span className="relative bg-white px-4 text-xs font-bold uppercase tracking-wider text-stone-500">OR</span>
        </div>

        {/* Google OAuth Button */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isLoading || isGoogleLoading}
          className="w-full inline-flex items-center justify-center gap-3 rounded-full border border-stone-400 dark:border-stone-400 bg-white dark:bg-white px-5 py-3 text-sm font-semibold text-black dark:text-black transition-colors hover:bg-stone-100 dark:hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
        >
          {isGoogleLoading ? (
            <svg className="animate-spin h-5 w-5 text-black" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114-3.41 0-6.19-2.78-6.19-6.19s2.78-6.19 6.19-6.19c1.47 0 2.82.51 3.9 1.36l3.05-3.05C18.91 2.49 15.77 1.5 12.24 1.5c-5.8 0-10.5 4.7-10.5 10.5s4.7 10.5 10.5 10.5c5.38 0 9.87-3.88 9.87-10.5 0-.61-.05-1.12-.14-1.72H12.24z" />
            </svg>
          )}
          <span>Continue with Google</span>
        </button>

        {/* Redirect */}
        <div className="mt-6 text-center text-sm font-semibold text-stone-600">
          <span>Already have a profile? </span>
          <a href="/account/login" className="text-black hover:underline font-bold">
            Sign in
          </a>
        </div>
      </div>
    </main>
  );
}