import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Dealer, Profile } from '../types/database';

type DemoRole = 'farmer' | 'dealer' | 'admin' | null;

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  dealer: Dealer | null;
  loading: boolean;
  isAdmin: boolean;
  isDealer: boolean;
  isDemoMode: boolean;
  setDemoRole: (role: DemoRole) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dealer, setDealer] = useState<Dealer | null>(null);
  const [demoRole, setDemoRoleState] = useState<DemoRole>(() => {
    if (isSupabaseConfigured) return null;
    const saved = localStorage.getItem('sg_fpo_demo_role');
    return saved === 'farmer' || saved === 'dealer' || saved === 'admin' ? saved : null;
  });
  const [loading, setLoading] = useState<boolean>(true);

  const loadProfileAndDealer = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      const prof = data as Profile;
      setProfile(prof);
    } else {
      setProfile(null);
    }

    // Load dealer record if user applied or is active dealer
    const { data: dData } = await supabase
      .from('dealers')
      .select('*')
      .eq('owner_id', userId)
      .maybeSingle();
    setDealer((dData as Dealer) || null);
  };

  const refreshProfile = async () => {
    if (session?.user?.id && isSupabaseConfigured) {
      await loadProfileAndDealer(session.user.id);
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session?.user?.id) {
        await loadProfileAndDealer(data.session.user.id);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession?.user?.id) {
        await loadProfileAndDealer(nextSession.user.id);
      } else {
        setProfile(null);
        setDealer(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const setDemoRole = (role: DemoRole) => {
    if (isSupabaseConfigured) return;
    setDemoRoleState(role);
    if (role) localStorage.setItem('sg_fpo_demo_role', role);
    else localStorage.removeItem('sg_fpo_demo_role');
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    } else {
      setDemoRole(null);
    }
    setSession(null);
    setProfile(null);
    setDealer(null);
  };

  const isDemoMode = !isSupabaseConfigured && demoRole !== null;
  const demoUser = isDemoMode
    ? ({ id: `demo-${demoRole}`, phone: '+919876543210' } as unknown as User)
    : null;
  const demoProfile: Profile | null = isDemoMode
    ? {
        id: `demo-${demoRole}`,
        phone: '+919876543210',
        full_name:
          demoRole === 'admin'
            ? 'Demo FPO Admin'
            : demoRole === 'dealer'
            ? 'Demo Tractor Dealer'
            : 'Demo Farmer Member',
        village: 'Shaligouraram',
        mandal: 'Shaligouraram',
        district: 'Nalgonda',
        land_acres: 3.5,
        primary_crops: ['Paddy', 'Cotton'],
        preferred_language: 'te',
        role: demoRole!,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    : null;
  const demoDealer: Dealer | null =
    isDemoMode && demoRole === 'dealer'
      ? {
          id: 'dddddddd-dddd-dddd-dddd-ddddddddddd1',
          owner_id: 'demo-dealer',
          business_name_en: '[DEMO] Shaligouraram Tractor & Drone Dealer',
          business_name_te: '[DEMO] శాలిగౌరారం ట్రాక్టర్ & డ్రోన్ డీలర్',
          service_category: 'machinery',
          phone: '+919876543210',
          village: 'Shaligouraram',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      : null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? demoUser,
        profile: profile ?? demoProfile,
        dealer: dealer ?? demoDealer,
        loading,
        isAdmin: isDemoMode
          ? demoRole === 'admin'
          : profile?.role === 'admin' && profile?.is_active !== false,
        isDealer: isDemoMode
          ? demoRole === 'dealer'
          : Boolean(dealer && dealer.is_active && profile?.is_active !== false),
        isDemoMode,
        setDemoRole,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
