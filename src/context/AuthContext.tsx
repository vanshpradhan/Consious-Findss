'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  provider: string;
  phone?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  isMockMode: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (data: { full_name: string; phone?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const isMockMode = !isSupabaseConfigured;

  // ----------------------------------------------------
  // Persistent Session Hydration & Event Listening
  // ----------------------------------------------------
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    async function initAuth() {
      if (isSupabaseConfigured) {
        // Real Supabase Mode
        // 1. Get initial session
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user) {
            await fetchAndSyncProfile(session.user);
          }
        } catch (err) {
          console.error('Supabase session fetch error:', err);
        } finally {
          setLoading(false);
        }

        // 2. Subscribe to auth state changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
          async (event, session) => {
            setLoading(true);
            if (session?.user) {
              await fetchAndSyncProfile(session.user);
            } else {
              setUser(null);
            }
            setLoading(false);
          }
        );
        unsubscribe = () => subscription.unsubscribe();
      } else {
        // Mock Mode Hydration
        if (typeof window !== 'undefined') {
          const storedUser = localStorage.getItem('mock_supabase_user');
          if (storedUser) {
            try {
              setUser(JSON.parse(storedUser));
            } catch {
              localStorage.removeItem('mock_supabase_user');
            }
          }
        }
        setLoading(false);
      }
    }

    initAuth();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isMockMode]);

  // Sync profile helper (real Supabase)
  async function fetchAndSyncProfile(supabaseUser: any): Promise<AuthUser | null> {
    try {
      let { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', supabaseUser.id)
        .maybeSingle();

      if (error) {
        console.warn('Database error fetching profile:', error);
      }

      // If database trigger has delay or is missing, dynamically upsert profile as a client fallback
      if (!profile) {
        const fallbackProfile = {
          id: supabaseUser.id,
          full_name: supabaseUser.user_metadata?.full_name || supabaseUser.user_metadata?.name || supabaseUser.email?.split('@')[0] || 'User',
          email: supabaseUser.email || '',
          avatar_url: supabaseUser.user_metadata?.avatar_url || supabaseUser.user_metadata?.picture || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(supabaseUser.email || 'User')}`,
          provider: supabaseUser.app_metadata?.provider || 'email',
          phone: supabaseUser.user_metadata?.phone || ''
        };

        const { data: newProfile, error: insertError } = await supabase
          .from('profiles')
          .upsert(fallbackProfile, { onConflict: 'id' })
          .select('*')
          .single();

        if (insertError) {
          console.error('Dynamic profile insertion failed:', insertError);
          profile = fallbackProfile;
        } else {
          profile = newProfile;
        }
      }

      const authUser: AuthUser = {
        id: supabaseUser.id,
        email: supabaseUser.email || '',
        full_name: profile.full_name || '',
        avatar_url: profile.avatar_url || '',
        provider: profile.provider || 'email',
        phone: profile.phone || '',
        created_at: profile.created_at,
        updated_at: profile.updated_at
      };

      setUser(authUser);
      return authUser;
    } catch (err) {
      console.error('Sync profile failed:', err);
      return null;
    }
  }

  // ----------------------------------------------------
  // Mock Database Helpers
  // ----------------------------------------------------
  const getMockProfiles = (): Record<string, any> => {
    if (typeof window === 'undefined') return {};
    try {
      const data = localStorage.getItem('mock_supabase_profiles');
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  };

  const saveMockProfile = (uid: string, data: any) => {
    if (typeof window === 'undefined') return;
    const profiles = getMockProfiles();
    profiles[uid] = { ...profiles[uid], ...data };
    localStorage.setItem('mock_supabase_profiles', JSON.stringify(profiles));
  };

  // ----------------------------------------------------
  // Exposed Actions
  // ----------------------------------------------------

  const signUp = async (email: string, password: string, fullName: string) => {
    const cleanEmail = email.trim().toLowerCase();
    
    if (isSupabaseConfigured) {
      // Real Supabase
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: fullName,
            avatar_url: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(fullName)}`
          }
        }
      });
      if (error) throw error;
      
      // If user session is returned directly, sync profile
      if (data.user) {
        await fetchAndSyncProfile(data.user);
      }
    } else {
      // Mock Mode
      const profiles = getMockProfiles();
      const existing = Object.values(profiles).some((p: any) => p.email === cleanEmail);
      if (existing) {
        throw new Error('An account with this email already exists.');
      }

      const id = 'mock_uuid_' + Math.random().toString(36).substring(2, 15);
      const avatar_url = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(fullName)}`;
      const profile = {
        id,
        full_name: fullName,
        email: cleanEmail,
        password, // stored locally plain text for mock verification
        avatar_url,
        provider: 'email',
        phone: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      saveMockProfile(id, profile);
      
      const authUser: AuthUser = {
        id,
        email: cleanEmail,
        full_name: fullName,
        avatar_url,
        provider: 'email',
        phone: '',
        created_at: profile.created_at,
        updated_at: profile.updated_at
      };

      setUser(authUser);
      localStorage.setItem('mock_supabase_user', JSON.stringify(authUser));
    }
  };

  const signIn = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured) {
      // Real Supabase
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });
      if (error) throw error;

      if (data.user) {
        await fetchAndSyncProfile(data.user);
      }
    } else {
      // Mock Mode
      const profiles = getMockProfiles();
      const match = Object.values(profiles).find((p: any) => p.email === cleanEmail) as any;
      if (!match) {
        throw new Error('User not found. Please register first.');
      }
      
      // Exempt admin password check for quick testing
      if (cleanEmail !== 'admin@conciousfinds.com' && match.password !== password) {
        throw new Error('Invalid login credentials.');
      }

      const authUser: AuthUser = {
        id: match.id,
        email: match.email,
        full_name: match.full_name,
        avatar_url: match.avatar_url,
        provider: match.provider || 'email',
        phone: match.phone || '',
        created_at: match.created_at,
        updated_at: new Date().toISOString()
      };

      saveMockProfile(match.id, { updated_at: authUser.updated_at });
      setUser(authUser);
      localStorage.setItem('mock_supabase_user', JSON.stringify(authUser));
    }
  };

  const signInWithGoogle = async () => {
    if (isSupabaseConfigured) {
      // Real Supabase OAuth
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/account`
        }
      });
      if (error) throw error;
    } else {
      // Mock Google OAuth
      const emailPrompt = prompt('Mock Google Login: Enter a Gmail address to simulate authentication', 'guest@gmail.com');
      if (!emailPrompt) {
        throw new Error('Google authentication cancelled.');
      }

      const cleanEmail = emailPrompt.trim().toLowerCase();
      if (!cleanEmail.endsWith('@gmail.com')) {
        throw new Error('Google login failed: only authentic @gmail.com domains allowed.');
      }

      const name = cleanEmail.split('@')[0];
      const id = 'mock_google_uuid_' + cleanEmail.replace(/[^a-z0-9]/g, '_');
      const avatar_url = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`;
      
      const profiles = getMockProfiles();
      let match = profiles[id];

      if (!match) {
        match = {
          id,
          full_name: name.charAt(0).toUpperCase() + name.slice(1),
          email: cleanEmail,
          avatar_url,
          provider: 'google',
          phone: '',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
      } else {
        match.updated_at = new Date().toISOString();
      }

      saveMockProfile(id, match);
      
      const authUser: AuthUser = {
        id,
        email: cleanEmail,
        full_name: match.full_name,
        avatar_url: match.avatar_url,
        provider: 'google',
        phone: match.phone || '',
        created_at: match.created_at,
        updated_at: match.updated_at
      };

      setUser(authUser);
      localStorage.setItem('mock_supabase_user', JSON.stringify(authUser));
    }
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem('mock_supabase_user');
      setUser(null);
    }
  };

  const resetPassword = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/account`
      });
      if (error) throw error;
    } else {
      // Mock reset
      const profiles = getMockProfiles();
      const match = Object.values(profiles).some((p: any) => p.email === cleanEmail);
      if (!match && cleanEmail !== 'admin@conciousfinds.com') {
        throw new Error('No account found with this email.');
      }
      alert(`[MOCK MODE] Password reset email successfully simulated for: ${cleanEmail}`);
    }
  };

  const updateProfile = async (data: { full_name: string; phone?: string }) => {
    if (!user) throw new Error('No authenticated session found.');

    if (isSupabaseConfigured) {
      // 1. Update Auth metadata
      const { error: authError } = await supabase.auth.updateUser({
        data: { full_name: data.full_name }
      });
      if (authError) throw authError;

      // 2. Update Database profiles table
      const { error: dbError } = await supabase
        .from('profiles')
        .update({
          full_name: data.full_name,
          phone: data.phone || '',
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id);
      if (dbError) throw dbError;

      setUser(prev => prev ? {
        ...prev,
        full_name: data.full_name,
        phone: data.phone || ''
      } : null);
    } else {
      // Mock update
      const profiles = getMockProfiles();
      if (profiles[user.id]) {
        profiles[user.id].full_name = data.full_name;
        profiles[user.id].phone = data.phone || '';
        profiles[user.id].updated_at = new Date().toISOString();
        localStorage.setItem('mock_supabase_profiles', JSON.stringify(profiles));
      }

      setUser(prev => prev ? {
        ...prev,
        full_name: data.full_name,
        phone: data.phone || ''
      } : null);

      const updatedAuthUser = {
        ...user,
        full_name: data.full_name,
        phone: data.phone || ''
      };
      localStorage.setItem('mock_supabase_user', JSON.stringify(updatedAuthUser));
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isMockMode,
      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      resetPassword,
      updateProfile
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
