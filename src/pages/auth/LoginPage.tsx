import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, PhoneCall, ShieldAlert, ShieldCheck, Truck, User } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { normalizeIndianPhone, otpSchema, phoneSchema } from '../../lib/validation';
import { useAuth } from '../../hooks/useAuth';

type LoginTab = 'farmer' | 'dealer' | 'admin';

export function LoginPage({ defaultRole }: { defaultRole?: LoginTab }) {
  const { lang } = useLanguage();
  const { user, isAdmin, isDealer, dealer, setDemoRole, setVerifiedAdminPhone } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialTab =
    defaultRole ||
    ((searchParams.get('role') as LoginTab | null) ?? 'farmer');
  const [roleTab, setRoleTab] = useState<LoginTab>(
    initialTab === 'dealer' || initialTab === 'admin' ? initialTab : 'farmer'
  );

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const otpFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!user) return;
    const from = (location.state as { from?: string } | null)?.from;
    if (from) {
      navigate(from);
      return;
    }
    if (isAdmin || roleTab === 'admin') {
      navigate(isAdmin ? '/admin' : '/book');
    } else if (isDealer || dealer || roleTab === 'dealer') {
      navigate('/dealer');
    } else {
      navigate('/book');
    }
  }, [user, isAdmin, isDealer, dealer, roleTab, navigate, location.state]);

  useEffect(() => {
    if (step !== 'otp' || !('OTPCredential' in window)) return;
    const ac = new AbortController();
    (navigator.credentials as unknown as {
      get: (opts: unknown) => Promise<{ code?: string } | null>;
    })
      .get({ otp: { transport: ['sms'] }, signal: ac.signal })
      .then((cred) => {
        if (cred?.code) {
          setOtp(cred.code);
          otpFormRef.current?.requestSubmit();
        }
      })
      .catch(() => {});

    return () => ac.abort();
  }, [step]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const parsed = phoneSchema.safeParse(phone);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Invalid phone number');
      return;
    }

    if (!isSupabaseConfigured) {
      setError(
        lang === 'te'
          ? 'లైవ్ OTP కోసం .env లో Supabase వివరాలు చేర్చండి లేదా క్రింద ఉన్న డెమో ప్రివ్యూ బటన్‌లను ఉపయోగించండి.'
          : 'Add Supabase keys in .env for live OTP, or use the Demo Preview buttons below.'
      );
      return;
    }

    setLoading(true);
    try {
      const normalized = normalizeIndianPhone(parsed.data);

      const { data: adminCheck, error: adminErr } = await supabase.rpc('admin_phone_login', {
        p_phone: normalized,
      });

      // Enforce Admin-only access for numbers in authorized_admins
      if (!adminErr && adminCheck?.authorized && roleTab !== 'admin') {
        throw new Error(
          lang === 'te'
            ? 'ఈ మొబైల్ నంబర్ కేవలం స్టాఫ్ అడ్మిన్ లాగిన్ కోసం మాత్రమే అనుమతించబడింది.'
            : 'This mobile number is restricted to Staff Admin access only. Please use the Staff Admin tab.'
        );
      }

      // Check DB authorized_admins table on Admin tab
      if (roleTab === 'admin') {
        if (adminErr) {
          throw new Error(
            adminErr.message.includes('admin_phone_login')
              ? 'Please run supabase/migration_v3_slides_admin.sql in Supabase SQL Editor first.'
              : adminErr.message
          );
        }
        if (!adminCheck?.authorized) {
          throw new Error(
            lang === 'te'
              ? 'ఈ నంబర్‌కు అడ్మిన్ అనుమతి లేదు.'
              : 'This mobile number is not authorised for Admin access.'
          );
        }
      }

      // Mandatory live SMS OTP for all 3 roles (Farmer, Dealer, Admin)
      const { error: otpError } = await supabase.auth.signInWithOtp({ phone: normalized });
      if (otpError) throw otpError;
      setStep('otp');
      setInfo(
        lang === 'te'
          ? `${normalized} నంబర్‌కు 6 అంకెల OTP పంపబడింది.`
          : `6-digit OTP sent to ${normalized}.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send OTP';
      if (msg.toLowerCase().includes('phone provider')) {
        setError(
          lang === 'te'
            ? 'Supabase Dashboard → Authentication → Providers → Phone లో Phone ప్రొవైడర్‌ను ON చేసి Test Phone Numbers జతచేయండి.'
            : 'Phone Auth is disabled in Supabase. Go to Supabase Dashboard → Authentication → Providers → Phone, turn it ON, and add Test Phone Numbers.'
        );
      } else if (msg.toLowerCase().includes('failed to fetch')) {
        setError(
          lang === 'te'
            ? 'సర్వర్‌కు కనెక్ట్ కాలేకపోయింది. దయచేసి ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.'
            : 'Network connection error while reaching Supabase. Please check your internet and try again.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsedOtp = otpSchema.safeParse(otp);
    if (!parsedOtp.success) {
      setError(parsedOtp.error.issues[0]?.message || 'Enter 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const normalized = normalizeIndianPhone(phone);
      const { error: verifyError } = await supabase.auth.verifyOtp({
        phone: normalized,
        token: parsedOtp.data,
        type: 'sms',
      });
      if (verifyError) throw verifyError;

      if (roleTab === 'admin') {
        setVerifiedAdminPhone(normalized);
        navigate('/admin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  };

  const tabs: Array<{ id: LoginTab; en: string; te: string; icon: typeof User }> = [
    { id: 'farmer', en: 'Farmer', te: 'రైతు', icon: User },
    { id: 'dealer', en: 'Dealer', te: 'డీలర్', icon: Truck },
    { id: 'admin', en: 'Admin (1-2 Staff)', te: 'అడ్మిన్', icon: ShieldCheck },
  ];

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-fpo-green-light text-fpo-green">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-fpo-green-dark">
              {lang === 'te' ? 'మొబైల్ OTP లాగిన్' : 'Mobile OTP Login'}
            </h1>
            <p className="text-xs font-medium text-stone-600">
              {lang === 'te'
                ? 'రైతు, డీలర్ లేదా FPO అడ్మిన్ పోర్టల్'
                : 'Choose your role to sign in'}
            </p>
          </div>
        </div>

        {/* Role Selector Tabs */}
        <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-2xl bg-fpo-cream p-1.5" role="tablist">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={roleTab === item.id}
                onClick={() => setRoleTab(item.id)}
                className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-extrabold transition-colors ${
                  roleTab === item.id
                    ? 'bg-fpo-green text-white shadow-sm'
                    : 'text-stone-700 hover:bg-stone-200/70'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'te' ? item.te : item.en}</span>
              </button>
            );
          })}
        </div>

        {/* Role-specific guidance */}
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-fpo-harvest-light/70 p-3.5 text-xs text-stone-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-fpo-harvest-dark" aria-hidden="true" />
          <p>
            {roleTab === 'dealer'
              ? lang === 'te'
                ? 'డీలర్ లాగిన్: OTP తర్వాత మీ పేరు, మొబైల్ నంబర్ & సేవా వివరాలు నమోదు చేయండి. FPO అడ్మిన్ ఆమోదించిన తర్వాతే డీలర్ డ్యాష్‌బోర్డ్ తెరుచుకుంటుంది.'
                : 'Dealer Login: After OTP, submit your name, mobile & business details. Access unlocks only after FPO Admin verifies and approves your account.'
              : roleTab === 'admin'
              ? lang === 'te'
                ? 'అడ్మిన్ లాగిన్: కేవలం 1-2 FPO సిబ్బంది నంబర్లకు మాత్రమే అడ్మిన్ అనుమతి ఉంటుంది.'
                : 'Admin Login: Restricted to 1–2 authorised FPO Staff Admin mobile numbers.'
              : lang === 'te'
              ? 'డెవలప్‌మెంట్ టెస్ట్ OTP: Supabase Test Phone Numbers (+919876543210=123456) ఉపయోగించండి.'
              : 'Dev Test OTP: Use Supabase Test Phone Numbers (e.g. +919876543210=123456).'}
          </p>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
            {error}
          </p>
        )}
        {info && (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
            {info}
          </p>
        )}

        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} className="mt-5 space-y-5" method="POST">
            <div>
              <label htmlFor="login-phone" className="mb-1.5 block text-sm font-bold text-stone-800">
                {lang === 'te' ? '10 అంకెల మొబైల్ నంబర్ *' : '10-Digit Mobile Number *'}
              </label>
              <p id="phone-hint" className="mb-2 text-xs text-stone-600">
                {lang === 'te' ? 'ఉదాహరణ: 9876543210' : 'Example: 9876543210 (+91 added automatically)'}
              </p>
              <input
                id="login-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-describedby="phone-hint"
                className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
                required
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              <PhoneCall className="h-5 w-5" aria-hidden="true" />
              {loading
                ? lang === 'te'
                  ? 'పంపుతోంది...'
                  : 'Sending...'
                : lang === 'te'
                ? 'OTP పొందండి'
                : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form ref={otpFormRef} onSubmit={handleVerifyOtp} className="mt-5 space-y-5" method="POST">
            <div>
              <label htmlFor="otp-input" className="mb-1.5 block text-sm font-bold text-stone-800">
                {lang === 'te' ? '6 అంకెల OTP కోడ్ *' : '6-Digit Verification Code *'}
              </label>
              <p id="otp-format-hint" className="mb-2 text-xs text-stone-600">
                {lang === 'te'
                  ? 'మీ ఫోన్‌కు వచ్చిన 6 అంకెల OTP ని నమోదు చేయండి.'
                  : 'Enter the 6-digit code sent to your phone.'}
              </p>
              <input
                id="otp-input"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                aria-describedby="otp-format-hint"
                className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-center font-mono text-xl font-bold tracking-[0.35em]"
                required
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading
                ? lang === 'te'
                  ? 'తనిఖీ చేస్తోంది...'
                  : 'Verifying...'
                : lang === 'te'
                ? 'నిర్ధారించి లాగిన్ అవ్వండి'
                : 'Verify & Login'}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setOtp('');
                setError('');
              }}
              className="btn-secondary w-full"
            >
              {lang === 'te' ? 'నంబర్ మార్చండి' : 'Change Mobile Number'}
            </button>
          </form>
        )}

        {/* Instant Demo Role Preview ONLY when .env Supabase is not configured */}
        {!isSupabaseConfigured && (
          <div className="mt-6 border-t border-stone-200 pt-5">
            <p className="text-center text-xs font-bold uppercase tracking-wider text-stone-500">
              {lang === 'te' ? 'డెమో ప్రివ్యూ (.env లేనప్పుడు)' : 'Demo Preview (Offline .env Mode)'}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDemoRole('farmer');
                  navigate('/book');
                }}
                className="min-h-10 rounded-xl border border-stone-300 bg-fpo-cream px-2 text-xs font-bold text-stone-800 hover:bg-fpo-green-light"
              >
                Farmer Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setDemoRole('dealer');
                  navigate('/dealer');
                }}
                className="min-h-10 rounded-xl border border-stone-300 bg-fpo-cream px-2 text-xs font-bold text-stone-800 hover:bg-fpo-green-light"
              >
                Dealer Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setDemoRole('admin');
                  navigate('/admin');
                }}
                className="min-h-10 rounded-xl border border-stone-300 bg-fpo-cream px-2 text-xs font-bold text-stone-800 hover:bg-fpo-harvest-light"
              >
                Admin Demo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
