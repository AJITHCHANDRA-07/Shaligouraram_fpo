import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Crop,
  ImagePlus,
  Languages,
  LogOut,
  MapPin,
  Moon,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Truck,
  UserCheck,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../lib/i18n';
import { useTheme } from '../../hooks/useTheme';
import { clearServicesCache } from '../../lib/dataApi';
import {
  compressImageToWebP,
  enhancePhotoWithCloudOrLocal,
  uploadImageToSupabase,
  type CompressedPhoto,
} from '../../lib/imageTools';
import { ImageCropEnhanceModal } from '../../components/ui/ImageCropEnhanceModal';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type {
  Booking,
  BookingStatus,
  DealerDriver,
  Service,
  ServiceCategory,
} from '../../types/database';

type ChargeUnit = 'per hour' | 'per acre';

export function DealerDashboardPage() {
  const { user, profile, dealer, isDealer, isAdmin, refreshProfile, signOut } = useAuth();
  const { lang, bi, toggleLang } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: 'bookings' | 'drivers' | 'services' =
    tabParam === 'drivers' || tabParam === 'services' ? tabParam : 'bookings';

  const setTab = (nextTab: 'bookings' | 'drivers' | 'services') => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextTab === 'bookings') next.delete('tab');
      else next.set('tab', nextTab);
      return next;
    });
  };

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [drivers, setDrivers] = useState<DealerDriver[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Drivers tab state + clickable per-driver Day-to-Day stats
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [driverLicense, setDriverLicense] = useState('');
  const [driverAadhar, setDriverAadhar] = useState('');
  const [driverEmail, setDriverEmail] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [selectedDriverStatsId, setSelectedDriverStatsId] = useState<string | null>(null);
  const [driverStatsRange, setDriverStatsRange] = useState<'today' | 'yesterday' | 'week' | 'date'>('week');
  const todayIso = new Date().toISOString().split('T')[0];
  const yesterdayIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  }, []);
  const [driverStatsDate, setDriverStatsDate] = useState<string>(todayIso);
  const driverDateInputRef = useRef<HTMLInputElement>(null);

  // Add New Service form state (Image/Logo + Title* + Price* + Charge Unit*)
  const [svcTitle, setSvcTitle] = useState('');
  const [svcPrice, setSvcPrice] = useState('');
  const [svcUnit, setSvcUnit] = useState<ChargeUnit>('per hour');
  const [svcCategory, setSvcCategory] = useState<ServiceCategory>('machinery');
  const [svcPhoto, setSvcPhoto] = useState<CompressedPhoto | null>(null);
  const [addingService, setAddingService] = useState(false);
  const [editingPriceMap, setEditingPriceMap] = useState<Record<string, string>>({});
  const [editingUnitMap, setEditingUnitMap] = useState<Record<string, ChargeUnit>>({});
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editSvcTitle, setEditSvcTitle] = useState('');
  const [busyServiceId, setBusyServiceId] = useState<string | null>(null);
  const svcFileInputRef = useRef<HTMLInputElement>(null);

  // Shared Crop & AI Enhance Modal state for Dealer Service Images
  const [cropTarget, setCropTarget] = useState<
    | { type: 'new-service'; src: string }
    | { type: 'existing-service'; service: Service }
    | null
  >(null);

  // Dealer access application state (for unapproved users)
  const [reqOwnerName, setReqOwnerName] = useState(profile?.full_name || '');
  const [reqBizName, setReqBizName] = useState('');
  const [reqPhone, setReqPhone] = useState(profile?.phone || user?.phone || '');
  const [reqVillage, setReqVillage] = useState(profile?.village || '');
  const [reqAadhar, setReqAadhar] = useState('');
  const [reqCategory, setReqCategory] = useState<ServiceCategory>('machinery');
  const [reqSubmitting, setReqSubmitting] = useState(false);

  const loadAll = async () => {
    if (!isSupabaseConfigured || (!isDealer && !isAdmin)) return;
    if (dealer && dealer.id !== 'dddddddd-dddd-dddd-dddd-ddddddddddd1') {
      const { data: dashData, error: dashErr } = await supabase.rpc('dealer_get_dashboard_data', {
        p_dealer_id: dealer.id,
      });
      if (!dashErr && dashData && typeof dashData === 'object') {
        const dObj = dashData as {
          services?: Service[];
          drivers?: DealerDriver[];
          bookings?: Booking[];
        };
        if (Array.isArray(dObj.bookings)) setBookings(dObj.bookings);
        if (Array.isArray(dObj.drivers)) setDrivers(dObj.drivers);
        if (Array.isArray(dObj.services)) {
          const list = dObj.services;
          setServices(list);
          setEditingPriceMap((prev) => {
            const next = { ...prev };
            list.forEach((s) => {
              if (next[s.id] === undefined) next[s.id] = String(s.price_inr);
            });
            return next;
          });
          setEditingUnitMap((prev) => {
            const next = { ...prev };
            list.forEach((s) => {
              if (!next[s.id]) next[s.id] = s.unit_en === 'per acre' ? 'per acre' : 'per hour';
            });
            return next;
          });
        }
        return;
      }
    }

    let bQuery = supabase
      .from('bookings')
      .select(
        '*, services(name_en, name_te), service_slots(slot_date, label_en, label_te), profiles!bookings_farmer_id_fkey(full_name, phone, village), dealer_drivers(id, driver_name, whatsapp_phone, vehicle_no)'
      )
      .order('created_at', { ascending: false });

    if (dealer) bQuery = bQuery.eq('dealer_id', dealer.id);
    const { data: bData } = await bQuery;
    if (bData) setBookings(bData as Booking[]);

    if (dealer) {
      const { data: dData } = await supabase
        .from('dealer_drivers')
        .select('*')
        .eq('dealer_id', dealer.id)
        .order('created_at', { ascending: false });
      if (dData) setDrivers(dData as DealerDriver[]);

      const { data: sData } = await supabase
        .from('services')
        .select('*')
        .eq('dealer_id', dealer.id)
        .order('sort_order');
      if (sData) {
        const list = sData as Service[];
        setServices(list);
        setEditingPriceMap((prev) => {
          const next = { ...prev };
          list.forEach((s) => {
            if (next[s.id] === undefined) next[s.id] = String(s.price_inr);
          });
          return next;
        });
        setEditingUnitMap((prev) => {
          const next = { ...prev };
          list.forEach((s) => {
            if (!next[s.id]) next[s.id] = s.unit_en === 'per acre' ? 'per acre' : 'per hour';
          });
          return next;
        });
      }
    }
  };

  useEffect(() => {
    loadAll();
    if (!isSupabaseConfigured || (!isDealer && !isAdmin)) return;
    const channel = supabase
      .channel('dealer-live-bookings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => loadAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, () => loadAll())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [dealer?.id, isDealer, isAdmin]);

  const submitDealerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSupabaseConfigured) return;
    setError('');
    setReqSubmitting(true);
    try {
      await supabase
        .from('profiles')
        .update({ full_name: reqOwnerName.trim(), village: reqVillage.trim() })
        .eq('id', user.id);

      const cleanAadhar = reqAadhar.replace(/\D/g, '');
      if (cleanAadhar.length !== 12) {
        throw new Error(
          lang === 'te' ? 'దయచేసి 12 అంకెల ఆధార్ నంబర్ నమోదు చేయండి.' : 'Please enter a valid 12-digit Aadhaar number.'
        );
      }

      const { error: dErr } = await supabase.from('dealers').insert({
        owner_id: user.id,
        business_name_en: reqBizName.trim(),
        business_name_te: reqBizName.trim(),
        service_category: reqCategory,
        phone: reqPhone.trim(),
        village: reqVillage.trim(),
        aadhar_number: cleanAadhar,
        is_active: false,
      });
      if (dErr) throw dErr;
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit dealer request');
    } finally {
      setReqSubmitting(false);
    }
  };

  // Gate 1: Dealer submitted request but FPO Admin hasn't approved yet
  if (dealer && !dealer.is_active && !isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm">
          <Clock className="mx-auto h-12 w-12 text-amber-600" aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-extrabold text-stone-900">
            {lang === 'te' ? 'అడ్మిన్ ఆమోదం కోసం వేచి ఉంది' : 'Waiting for FPO Admin Approval'}
          </h1>
          <p className="mt-2 text-sm text-stone-700">
            {lang === 'te'
              ? `మీ డీలర్ అభ్యర్థన (${dealer.business_name_en} • ${dealer.phone}) FPO అడ్మిన్ వద్ద పరిశీలనలో ఉంది. ఆమోదించిన తర్వాత మీకు డీలర్ డాష్‌బోర్డ్ తెరుచుకుంటుంది.`
              : `Your dealer request (${dealer.business_name_en} • ${dealer.phone}) is under review by the FPO Staff Admin.`}
          </p>
        </div>
      </div>
    );
  }

  // Gate 2: Logged-in user hasn't registered as a Dealer yet
  if (!isDealer && !isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-fpo-soil text-white">
              <Truck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold text-stone-900">
                {lang === 'te' ? 'డీలర్ అనుమతి అభ్యర్థన' : 'Request Dealer Access'}
              </h1>
              <p className="text-xs text-stone-600">
                {lang === 'te'
                  ? 'మీ పేరు మరియు మొబైల్ నంబర్ నమోదు చేయండి — అడ్మిన్ ఆమోదించిన తర్వాత లాగిన్ అవుతుంది.'
                  : 'Submit your details. FPO Admin checks your mobile & name before activating Dealer access.'}
              </p>
            </div>
          </div>

          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

          <form onSubmit={submitDealerRequest} className="mt-5 space-y-4">
            <input
              type="text"
              placeholder={lang === 'te' ? 'మీ పూర్తి పేరు *' : 'Owner Full Name *'}
              value={reqOwnerName}
              onChange={(e) => setReqOwnerName(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-3"
              required
            />
            <input
              type="text"
              placeholder={lang === 'te' ? 'వ్యాపారం / సర్వీస్ పేరు *' : 'Business / Service Name *'}
              value={reqBizName}
              onChange={(e) => setReqBizName(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-3"
              required
            />
            <input
              type="tel"
              placeholder={lang === 'te' ? 'మొబైల్ నంబర్ *' : 'Mobile Number *'}
              value={reqPhone}
              onChange={(e) => setReqPhone(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-3"
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder={lang === 'te' ? 'గ్రామం *' : 'Village *'}
                value={reqVillage}
                onChange={(e) => setReqVillage(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-stone-300 px-3"
                required
              />
              <select
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value as ServiceCategory)}
                className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3"
                required
              >
                <option value="machinery">Tractor &amp; Machinery</option>
                <option value="drone">Drone Spraying</option>
                <option value="drip_sprayers">Drip &amp; Power Sprayers</option>
                <option value="soil_testing">Soil Testing</option>
                <option value="transport_storage">Transport &amp; Storage</option>
              </select>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={12}
              placeholder={lang === 'te' ? '12 అంకెల ఆధార్ నంబర్ *' : '12-Digit Aadhaar Number *'}
              value={reqAadhar}
              onChange={(e) => setReqAadhar(e.target.value.replace(/\D/g, ''))}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-3"
              required
            />
            <button type="submit" disabled={reqSubmitting} className="btn-primary w-full">
              {reqSubmitting ? 'Submitting...' : lang === 'te' ? 'డీలర్ అభ్యర్థన పంపండి' : 'Submit for Admin Approval'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const updateBooking = async (
    bookingId: string,
    status: BookingStatus,
    driverId?: string | null
  ) => {
    setError('');
    const { error: err } = await supabase.rpc('admin_update_booking_status', {
      p_booking_id: bookingId,
      p_status: status,
      p_rejection_reason: null,
      p_driver_id: driverId ?? null,
      p_mark_whatsapp_sent: false,
    });
    if (err) {
      // Direct update fallback if needed
      const { error: directErr } = await supabase
        .from('bookings')
        .update({
          status,
          ...(driverId ? { assigned_driver_id: driverId } : {}),
        })
        .eq('id', bookingId);
      if (directErr) setError(err.message);
      else await loadAll();
    } else {
      await loadAll();
    }
  };

  const addDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealer) return;
    setError('');
    setStatusMsg('');
    const { error: err } = await supabase.from('dealer_drivers').insert({
      dealer_id: dealer.id,
      driver_name: driverName.trim(),
      whatsapp_phone: driverPhone.trim(),
      license_no: driverLicense.trim(),
      aadhar_number: driverAadhar.trim(),
      email: driverEmail.trim() || null,
      vehicle_no: vehicleNo.trim() || null,
    });
    if (err) setError(err.message);
    else {
      setDriverName('');
      setDriverPhone('');
      setDriverLicense('');
      setDriverAadhar('');
      setDriverEmail('');
      setVehicleNo('');
      setStatusMsg(lang === 'te' ? 'డ్రైవర్ నమోదు చేయబడింది!' : 'Driver registered!');
      loadAll();
    }
  };

  const handleServicePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageToWebP(file);
      if (svcPhoto) URL.revokeObjectURL(svcPhoto.previewUrl);
      setSvcPhoto(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image');
    }
  };

  const handleAddDealerService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealer) return;
    const trimmedTitle = svcTitle.trim();
    const numericPrice = Number(svcPrice);
    if (!trimmedTitle) {
      setError(lang === 'te' ? 'సేవ పేరు తప్పనిసరి.' : 'Service title is required.');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice < 0 || svcPrice.trim() === '') {
      setError(lang === 'te' ? 'ధర (₹) తప్పనిసరి.' : 'Price (₹) is required.');
      return;
    }
    setError('');
    setStatusMsg('');
    setAddingService(true);
    try {
      let imageUrl: string | null = null;
      if (svcPhoto) {
        const { photo: enhanced } = await enhancePhotoWithCloudOrLocal(svcPhoto.previewUrl);
        imageUrl = await uploadImageToSupabase(enhanced, 'services', 0);
        URL.revokeObjectURL(enhanced.previewUrl);
      }

      const unitTe = svcUnit === 'per acre' ? 'ఎకరాకు' : 'గంటకు';
      const { error: rpcErr } = await supabase.rpc('dealer_add_service', {
        p_dealer_id: dealer.id,
        p_name_en: trimmedTitle,
        p_name_te: trimmedTitle,
        p_price_inr: numericPrice,
        p_unit_en: svcUnit,
        p_unit_te: unitTe,
        p_category: svcCategory,
        p_image_url: imageUrl,
        p_description_en: `${trimmedTitle} by ${dealer.business_name_en}`,
        p_description_te: `${trimmedTitle} — ${dealer.business_name_te}`,
      });

      if (rpcErr) {
        if (rpcErr.message.includes('schema cache') || rpcErr.message.includes('dealer_add_service')) {
          throw new Error(
            'Please run supabase/migration_v7_dealer_services_and_driver_stats.sql in Supabase Dashboard -> SQL Editor first.'
          );
        }
        throw new Error(rpcErr.message);
      }

      clearServicesCache();
      if (svcPhoto) URL.revokeObjectURL(svcPhoto.previewUrl);
      setSvcPhoto(null);
      setSvcTitle('');
      setSvcPrice('');
      if (svcFileInputRef.current) svcFileInputRef.current.value = '';
      setStatusMsg(
        lang === 'te'
          ? 'కొత్త సేవ జోడించబడింది — రైతు & అడ్మిన్ పేజీలలో ప్రత్యక్షంగా కనిపిస్తుంది!'
          : 'Service added and live on Farmer Services & Admin Dashboard!'
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add service');
    } finally {
      setAddingService(false);
    }
  };

  const handleSaveServicePrice = async (s: Service) => {
    const newPrice = Number(editingPriceMap[s.id] ?? s.price_inr);
    const newUnit = editingUnitMap[s.id] ?? (s.unit_en === 'per acre' ? 'per acre' : 'per hour');
    const unitTe = newUnit === 'per acre' ? 'ఎకరాకు' : 'గంటకు';
    if (Number.isNaN(newPrice) || newPrice < 0) {
      setError(lang === 'te' ? 'సరైన ధర నమోదు చేయండి.' : 'Enter a valid price.');
      return;
    }
    setError('');
    setStatusMsg('');
    setBusyServiceId(s.id);
    try {
      const { error: rpcErr } = await supabase.rpc('dealer_update_service', {
        p_service_id: s.id,
        p_price_inr: newPrice,
        p_unit_en: newUnit,
        p_unit_te: unitTe,
      });
      if (rpcErr) {
        const { error: directErr } = await supabase
          .from('services')
          .update({ price_inr: newPrice, unit_en: newUnit, unit_te: unitTe })
          .eq('id', s.id);
        if (directErr) throw new Error(directErr.message);
      }
      clearServicesCache();
      setStatusMsg(lang === 'te' ? 'ధర అప్‌డేట్ చేయబడింది!' : 'Daily price updated live!');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update price');
    } finally {
      setBusyServiceId(null);
    }
  };

  const handleSaveServiceEdit = async (s: Service) => {
    const trimmed = editSvcTitle.trim();
    if (!trimmed) {
      setError(lang === 'te' ? 'సేవ పేరు తప్పనిసరి.' : 'Service title is required.');
      return;
    }
    setError('');
    setStatusMsg('');
    setBusyServiceId(s.id);
    try {
      const { error: rpcErr } = await supabase.rpc('dealer_update_service', {
        p_service_id: s.id,
        p_name_en: trimmed,
        p_name_te: trimmed,
      });
      if (rpcErr) {
        const { error: directErr } = await supabase
          .from('services')
          .update({ name_en: trimmed, name_te: trimmed })
          .eq('id', s.id);
        if (directErr) throw new Error(directErr.message);
      }
      clearServicesCache();
      setEditingServiceId(null);
      setStatusMsg(lang === 'te' ? 'సేవ పేరు అప్‌డేట్ చేయబడింది!' : 'Service updated live!');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update service');
    } finally {
      setBusyServiceId(null);
    }
  };

  const handleDeleteService = async (s: Service) => {
    if (!dealer) return;
    setError('');
    setStatusMsg('');
    setBusyServiceId(s.id);
    try {
      const { error: rpcErr } = await supabase.rpc('dealer_delete_service', {
        p_service_id: s.id,
        p_dealer_id: dealer.id,
      });
      if (rpcErr) {
        const { error: directErr } = await supabase
          .from('services')
          .delete()
          .eq('id', s.id)
          .eq('dealer_id', dealer.id);
        if (directErr) throw new Error(directErr.message);
      }
      clearServicesCache();
      setServices((prev) => prev.filter((item) => item.id !== s.id));
      setStatusMsg(lang === 'te' ? 'సేవ తొలగించబడింది.' : 'Service deleted.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete service');
    } finally {
      setBusyServiceId(null);
    }
  };

  const handleEnhanceServiceImage = async (s: Service) => {
    if (!s.image_url) return;
    setError('');
    setStatusMsg('');
    setBusyServiceId(s.id);
    try {
      const { photo } = await enhancePhotoWithCloudOrLocal(s.image_url);
      const uploadedUrl = await uploadImageToSupabase(photo, 'services', 0);
      URL.revokeObjectURL(photo.previewUrl);

      const { error: rpcErr } = await supabase.rpc('dealer_update_service', {
        p_service_id: s.id,
        p_image_url: uploadedUrl,
      });
      if (rpcErr) {
        await supabase.from('services').update({ image_url: uploadedUrl }).eq('id', s.id);
      }
      clearServicesCache();
      setStatusMsg(lang === 'te' ? 'సేవ చిత్రం AI తో మెరుగుపరచబడింది!' : 'Service image enhanced live!');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to enhance image');
    } finally {
      setBusyServiceId(null);
    }
  };

  const toggleService = async (s: Service) => {
    setBusyServiceId(s.id);
    const { error: rpcErr } = await supabase.rpc('dealer_update_service', {
      p_service_id: s.id,
      p_is_available: !s.is_available,
    });
    if (rpcErr) {
      await supabase.from('services').update({ is_available: !s.is_available }).eq('id', s.id);
    }
    clearServicesCache();
    setBusyServiceId(null);
    loadAll();
  };

  // Clickable Driver Day-to-Day Stats computation
  const activeDriverStatsObj = drivers.find((d) => d.id === selectedDriverStatsId) || null;
  const driverWeekDates = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().split('T')[0];
    });
  }, []);

  const driverTargetDates =
    driverStatsRange === 'today'
      ? [todayIso]
      : driverStatsRange === 'yesterday'
      ? [yesterdayIso]
      : driverStatsRange === 'date'
      ? [driverStatsDate]
      : driverWeekDates;

  const driverBookingsForSelected = activeDriverStatsObj
    ? bookings.filter((b) => b.assigned_driver_id === activeDriverStatsObj.id)
    : [];

  const driverDayRows = driverTargetDates.map((iso) => {
    const dayItems = driverBookingsForSelected.filter(
      (b) => (b.service_slots?.slot_date || b.created_at.slice(0, 10)) === iso
    );
    const completed = dayItems.filter((b) => b.status === 'Completed').length;
    const active = dayItems.filter((b) => b.status === 'Requested' || b.status === 'Approved').length;
    return { iso, completed, active, total: completed + active };
  });

  const driverCompletedSummary = driverDayRows.reduce((acc, r) => acc + r.completed, 0);
  const driverActiveSummary = driverDayRows.reduce((acc, r) => acc + r.active, 0);
  const defaultActiveDriver = drivers[0] || null;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3.5 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Night Mode'}
          title={isDark ? 'Day Mode' : 'Night Mode'}
          className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#BECABC]/70 bg-white px-3.5 text-[#1B1C1A] hover:bg-[#F4F4F0]"
        >
          {isDark ? <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" /> : <Moon className="h-4 w-4 text-[#167A3E]" aria-hidden="true" />}
        </button>
        <button
          type="button"
          onClick={toggleLang}
          aria-label={lang === 'te' ? 'Switch to English' : 'తెలుగులోకి మార్చండి'}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#BECABC]/70 bg-white px-3.5 text-xs font-semibold text-[#1B1C1A] hover:bg-[#F4F4F0] sm:text-sm"
        >
          <Languages className="h-4 w-4 text-[#167A3E]" aria-hidden="true" />
          <span>{lang === 'te' ? 'EN' : 'తెలుగు'}</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            navigate('/dealer/login', { replace: true });
          }}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#BECABC]/70 bg-white px-3.5 text-xs font-semibold text-[#1B1C1A] hover:bg-[#F4F4F0] sm:text-sm"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{lang === 'te' ? 'లాగ్ అవుట్' : 'Logout'}</span>
        </button>
      </div>

      <div className="rounded-2xl border border-[#BECABC]/70 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-fpo-soil text-white sm:h-12 sm:w-12">
              <Truck className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-stone-900 sm:text-2xl">
                {dealer ? bi(dealer.business_name_en, dealer.business_name_te) : 'Shaligouraram Dealers'}
              </h1>
              <p className="text-xs font-semibold text-fpo-green-dark">
                {lang === 'te'
                  ? 'బుకింగ్స్ చూడండి • డ్రైవర్ పని గణాంకాలు • సేవలు & రోజువారీ ధరలు'
                  : 'View bookings • Driver daily stats • Manage services & daily prices'}
              </p>
            </div>
          </div>

          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
            {([
              { key: 'bookings', en: 'Bookings', te: 'బుకింగ్స్' },
              { key: 'drivers', en: 'Drivers', te: 'డ్రైవర్లు' },
              { key: 'services', en: 'Services', te: 'సేవలు' },
            ] as const).map((tItem) => (
              <button
                key={tItem.key}
                type="button"
                onClick={() => setTab(tItem.key)}
                className={`min-h-11 rounded-xl px-3 text-xs font-bold sm:px-4 sm:text-sm ${
                  tab === tItem.key
                    ? 'bg-fpo-green text-white shadow-sm'
                    : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                }`}
              >
                {lang === 'te' ? tItem.te : tItem.en}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
          {error}
        </p>
      )}
      {statusMsg && (
        <p role="status" className="rounded-xl bg-[#E9F4E6] p-3 text-sm font-semibold text-[#005F2C]">
          {statusMsg}
        </p>
      )}

      {/* TAB 1: BOOKINGS (Clean Farmer Submission View + Auto/Assigned Driver + Mark Completed) */}
      {tab === 'bookings' && (
        <div className="grid gap-4">
          {bookings.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600">
              {lang === 'te' ? 'మీ సేవలకు ఇంకా బుకింగ్స్ లేవు.' : 'No bookings received for your services yet.'}
            </div>
          ) : (
            bookings.map((b) => {
              const assignedDriver = b.dealer_drivers || defaultActiveDriver;
              return (
                <div
                  key={b.id}
                  className="rounded-2xl border border-[#BECABC]/70 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-fpo-soil">{b.booking_code}</span>
                        <StatusBadge status={b.status} />
                      </div>
                      <h2 className="mt-1 text-lg font-bold text-stone-900">
                        {b.services ? bi(b.services.name_en, b.services.name_te) : 'Service Booking'}
                      </h2>
                    </div>
                    <p className="tabular-nums text-lg font-extrabold text-fpo-green-dark">
                      ₹{b.estimated_total}
                    </p>
                  </div>

                  <div className="mt-3 grid gap-2.5 text-sm text-stone-700 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="flex items-start gap-2 rounded-xl bg-[#FAF9F5] p-3">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#167A3E]" aria-hidden="true" />
                      <div>
                        <span className="block text-[11px] font-semibold text-stone-500">
                          {lang === 'te' ? 'గ్రామం / స్థలం' : 'Location'}
                        </span>
                        <span className="font-semibold text-stone-900">
                          {b.profiles?.village || 'Shaligouraram'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl bg-[#FAF9F5] p-3">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#167A3E]" aria-hidden="true" />
                      <div>
                        <span className="block text-[11px] font-semibold text-stone-500">
                          {lang === 'te' ? 'తేదీ & సమయం' : 'Date & Arrival Time'}
                        </span>
                        <span className="font-semibold text-stone-900">
                          {b.service_slots?.slot_date || '—'}{' '}
                          {b.notes ? `• ${b.notes.replace('Arrival Time:', '').trim()}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl bg-[#FAF9F5] p-3">
                      <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#167A3E]" aria-hidden="true" />
                      <div>
                        <span className="block text-[11px] font-semibold text-stone-500">
                          {lang === 'te' ? 'రైతు మొబైల్' : 'Farmer Mobile'}
                        </span>
                        <a
                          href={`tel:${b.profiles?.phone || ''}`}
                          className="font-semibold text-[#005F2C] hover:underline"
                        >
                          {b.profiles?.phone || '—'}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl bg-[#E9F4E6]/60 p-3">
                      <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#167A3E]" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <span className="block text-[11px] font-semibold text-[#005F2C]">
                          {lang === 'te' ? 'వెళ్తున్న డ్రైవర్' : 'Assigned Driver'}
                        </span>
                        <span className="block truncate font-semibold text-stone-900">
                          {assignedDriver ? assignedDriver.driver_name : lang === 'te' ? 'డ్రైవర్‌ను ఎంచుకోండి' : 'Unassigned'}
                        </span>
                        {assignedDriver?.whatsapp_phone && (
                          <a
                            href={`tel:${assignedDriver.whatsapp_phone}`}
                            className="text-xs font-semibold text-[#005F2C] hover:underline"
                          >
                            {assignedDriver.whatsapp_phone}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {b.status !== 'Completed' && b.status !== 'Cancelled' && (
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 pt-2">
                      {drivers.length > 0 && (
                        <select
                          aria-label="Select driver"
                          value={b.assigned_driver_id || defaultActiveDriver?.id || ''}
                          onChange={(e) =>
                            updateBooking(b.id, b.status === 'Requested' ? 'Approved' : b.status, e.target.value)
                          }
                          className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold"
                        >
                          {drivers.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.driver_name} ({d.whatsapp_phone})
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateBooking(b.id, 'Completed', b.assigned_driver_id || defaultActiveDriver?.id)
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#167A3E] px-4 text-xs font-semibold text-white hover:bg-[#005F2C]"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {lang === 'te' ? 'పూర్తయిందిగా గుర్తించండి' : 'Mark Completed'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: DRIVERS (Register + Click Driver Name -> Day-to-Day Stats with Today/Yesterday/Week/Calendar) */}
      {tab === 'drivers' && (
        <div className="space-y-6">
          <form
            onSubmit={addDriver}
            className="grid gap-3 rounded-2xl border border-[#BECABC]/70 bg-white p-4 shadow-sm sm:grid-cols-3 sm:p-5"
          >
            <div className="sm:col-span-3">
              <h2 className="text-base font-bold text-stone-900">
                {lang === 'te' ? 'కొత్త డ్రైవర్ నమోదు' : 'Register New Driver'}
              </h2>
            </div>
            <input
              type="text"
              placeholder={lang === 'te' ? 'డ్రైవర్ పేరు *' : 'Driver Name *'}
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
              required
            />
            <input
              type="tel"
              placeholder={lang === 'te' ? 'డ్రైవర్ మొబైల్ నంబర్ *' : 'Driver Mobile Number *'}
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
              required
            />
            <input
              type="text"
              placeholder={lang === 'te' ? 'డ్రైవింగ్ లైసెన్స్ నంబర్ *' : 'Driver License No *'}
              value={driverLicense}
              onChange={(e) => setDriverLicense(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
              required
            />
            <input
              type="text"
              placeholder={lang === 'te' ? 'ఆధార్ నంబర్ *' : 'Aadhar Number *'}
              value={driverAadhar}
              onChange={(e) => setDriverAadhar(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
              required
            />
            <input
              type="email"
              placeholder={lang === 'te' ? 'డ్రైవర్ ఇమెయిల్ (ఐచ్ఛికం)' : 'Driver Email (Optional)'}
              value={driverEmail}
              onChange={(e) => setDriverEmail(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
            />
            <input
              type="text"
              placeholder={lang === 'te' ? 'వాహనం / డ్రోన్ ID' : 'Vehicle / Drone ID'}
              value={vehicleNo}
              onChange={(e) => setVehicleNo(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
            />
            <button type="submit" className="btn-primary sm:col-span-3 sm:w-fit">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {lang === 'te' ? 'డ్రైవర్‌ను జోడించండి' : 'Register Driver'}
            </button>
          </form>

          {/* Registered Drivers List — Click any driver name to open their Day-to-Day Stats */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-stone-900">
              {lang === 'te'
                ? 'నమోదైన డ్రైవర్లు (రోజువారీ పని గణాంకాలు చూడటానికి పేరుపై క్లిక్ చేయండి)'
                : 'Registered Drivers (Click a driver name to view daily completed stats)'}
            </h2>
            {drivers.length === 0 ? (
              <p className="rounded-2xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
                {lang === 'te' ? 'ఇంకా డ్రైవర్లు నమోదు కాలేదు.' : 'No drivers registered yet.'}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {drivers.map((d) => {
                  const isSelected = selectedDriverStatsId === d.id;
                  const completedTotal = bookings.filter(
                    (b) => b.assigned_driver_id === d.id && b.status === 'Completed'
                  ).length;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDriverStatsId(isSelected ? null : d.id)}
                      className={`flex flex-col items-start gap-1 rounded-2xl border p-4 text-left transition-colors ${
                        isSelected
                          ? 'border-2 border-[#167A3E] bg-[#E9F4E6]/50 shadow-sm'
                          : 'border-stone-200 bg-white hover:border-[#167A3E]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-base font-bold text-stone-900">{d.driver_name}</span>
                        <span className="tabular-nums rounded-full bg-[#E9F4E6] px-2.5 py-0.5 text-xs font-semibold text-[#005F2C]">
                          {completedTotal} {lang === 'te' ? 'పూర్తయినవి' : 'Done'}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600">
                        {d.whatsapp_phone} {d.vehicle_no ? `• ${d.vehicle_no}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Per-Driver Day-to-Day Stats Panel */}
          {activeDriverStatsObj && (
            <div className="space-y-4 rounded-2xl border border-[#167A3E]/40 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#005F2C]">
                    {lang === 'te' ? 'డ్రైవర్ రోజువారీ గణాంకాలు' : 'Driver Day-to-Day Stats'}
                  </span>
                  <h3 className="text-lg font-bold text-stone-900">{activeDriverStatsObj.driver_name}</h3>
                </div>

                <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#BECABC]/60 bg-[#F4F4F0] p-1">
                  {([
                    { key: 'today', en: 'Today', te: 'ఈ రోజు' },
                    { key: 'yesterday', en: 'Yesterday', te: 'నిన్న' },
                    { key: 'week', en: 'Week', te: 'వారం' },
                  ] as const).map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setDriverStatsRange(r.key)}
                      className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                        driverStatsRange === r.key
                          ? 'bg-white text-[#1B1C1A] shadow-sm'
                          : 'text-[#3F493F]'
                      }`}
                    >
                      {lang === 'te' ? r.te : r.en}
                    </button>
                  ))}
                  <div className="relative flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        const input = driverDateInputRef.current;
                        if (!input) return;
                        input.focus();
                        if (typeof input.showPicker === 'function') {
                          try {
                            input.showPicker();
                          } catch {
                            input.click();
                          }
                        } else {
                          input.click();
                        }
                      }}
                      className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                        driverStatsRange === 'date' ? 'bg-white text-[#005F2C] shadow-sm' : 'text-[#3F493F]'
                      }`}
                    >
                      <Calendar className="h-4 w-4 text-[#005F2C]" aria-hidden="true" />
                      <span className="tabular-nums">
                        {driverStatsRange === 'date' ? driverStatsDate : lang === 'te' ? 'తేదీ' : 'Calendar'}
                      </span>
                    </button>
                    <input
                      ref={driverDateInputRef}
                      type="date"
                      value={driverStatsDate}
                      onChange={(e) => {
                        if (e.target.value) {
                          setDriverStatsDate(e.target.value);
                          setDriverStatsRange('date');
                        }
                      }}
                      className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
                      tabIndex={-1}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                <div className="rounded-xl bg-[#E9F4E6] p-3.5">
                  <span className="text-xs font-semibold text-[#005F2C]">
                    {lang === 'te' ? 'పూర్తయిన పనులు' : 'Completed Works'}
                  </span>
                  <p className="tabular-nums mt-1 text-2xl font-bold text-[#005F2C]">
                    {driverCompletedSummary}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF9F5] p-3.5">
                  <span className="text-xs font-semibold text-stone-600">
                    {lang === 'te' ? 'నడుస్తున్న / కేటాయించినవి' : 'Active / Assigned'}
                  </span>
                  <p className="tabular-nums mt-1 text-2xl font-bold text-stone-900">
                    {driverActiveSummary}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#F4F4F0] text-stone-600">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">{lang === 'te' ? 'తేదీ' : 'Date'}</th>
                      <th className="px-4 py-2.5 text-right font-semibold">{lang === 'te' ? 'పూర్తయినవి' : 'Completed'}</th>
                      <th className="px-4 py-2.5 text-right font-semibold">{lang === 'te' ? 'యాక్టివ్' : 'Active'}</th>
                      <th className="px-4 py-2.5 text-right font-semibold">{lang === 'te' ? 'మొత్తం' : 'Total'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {driverDayRows.map((row) => (
                      <tr key={row.iso}>
                        <td className="px-4 py-2.5 font-medium text-stone-900">
                          {row.iso === todayIso
                            ? `${row.iso} (${lang === 'te' ? 'ఈ రోజు' : 'Today'})`
                            : row.iso === yesterdayIso
                            ? `${row.iso} (${lang === 'te' ? 'నిన్న' : 'Yesterday'})`
                            : row.iso}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-bold text-[#005F2C]">
                          {row.completed}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right text-stone-700">
                          {row.active}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-stone-900">
                          {row.total}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SERVICES (Add Multiple Services + Logo/Image + Crop/Ratio + AI Enhance + Editable Daily Price + Per Hour / Per Acre) */}
      {tab === 'services' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddDealerService}
            className="space-y-4 rounded-2xl border border-[#BECABC]/70 bg-white p-4 shadow-sm sm:p-6"
          >
            <div className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-[#167A3E]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-stone-900">
                {lang === 'te' ? 'కొత్త సేవను జోడించండి (ట్రాక్టర్, డ్రోన్ మొదలైనవి)' : 'Add a New Service (Tractor, Drone, etc.)'}
              </h2>
            </div>

            {/* Service Logo / Photo Upload + Crop & AI Enhance */}
            <div>
              <span className="mb-1.5 block text-sm font-semibold text-stone-800">
                {lang === 'te' ? 'సేవ చిత్రం / లోగో' : 'Service Image / Logo'}
              </span>
              {!svcPhoto ? (
                <label
                  htmlFor="dealer-svc-photo"
                  className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#BECABC] bg-[#FAF9F5] p-4 text-center hover:border-[#167A3E]"
                >
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#E9F4E6] text-[#167A3E]">
                    <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-stone-800">
                    {lang === 'te' ? 'సేవ చిత్రాన్ని ఎంచుకోండి (Crop & AI Enhance అందుబాటులో)' : 'Tap to upload service image (Ratio Crop & AI Enhance included)'}
                  </span>
                </label>
              ) : (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#BECABC] bg-[#FAF9F5] p-3">
                  <img
                    src={svcPhoto.previewUrl}
                    alt="Service preview"
                    className="h-20 w-32 rounded-xl bg-white object-contain"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCropTarget({ type: 'new-service', src: svcPhoto.previewUrl })}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#BECABC] bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                    >
                      <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                      Crop / Ratio
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(svcPhoto.previewUrl);
                        setSvcPhoto(null);
                        if (svcFileInputRef.current) svcFileInputRef.current.value = '';
                      }}
                      className="inline-flex min-h-[38px] items-center rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
              <input
                id="dealer-svc-photo"
                ref={svcFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleServicePhotoSelect}
                className="sr-only"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="svc-title" className="mb-1 block text-xs font-semibold text-stone-800">
                  {lang === 'te' ? 'సేవ పేరు *' : 'Service Title *'}
                </label>
                <input
                  id="svc-title"
                  type="text"
                  placeholder={lang === 'te' ? 'ఉదా: ట్రాక్టర్ / డ్రోన్ సేవ' : 'e.g. Tractor / Drone Spray'}
                  value={svcTitle}
                  onChange={(e) => setSvcTitle(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="svc-price" className="mb-1 block text-xs font-semibold text-stone-800">
                  {lang === 'te' ? 'ధర (₹) *' : 'Price (₹) *'}
                </label>
                <input
                  id="svc-price"
                  type="number"
                  min={0}
                  placeholder="700"
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="svc-unit" className="mb-1 block text-xs font-semibold text-stone-800">
                  {lang === 'te' ? 'చార్జ్ విధానం *' : 'Charge Basis *'}
                </label>
                <select
                  id="svc-unit"
                  value={svcUnit}
                  onChange={(e) => setSvcUnit(e.target.value as ChargeUnit)}
                  className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold"
                  required
                >
                  <option value="per hour">{lang === 'te' ? 'గంటకు (Per Hour)' : 'Per Hour'}</option>
                  <option value="per acre">{lang === 'te' ? 'ఎకరాకు (Per Acre)' : 'Per Acre'}</option>
                </select>
              </div>

              <div>
                <label htmlFor="svc-cat" className="mb-1 block text-xs font-semibold text-stone-800">
                  {lang === 'te' ? 'విభాగం' : 'Category'}
                </label>
                <select
                  id="svc-cat"
                  value={svcCategory}
                  onChange={(e) => setSvcCategory(e.target.value as ServiceCategory)}
                  className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
                >
                  <option value="machinery">Tractor &amp; Machinery</option>
                  <option value="drone">Drone Spraying</option>
                  <option value="drip_sprayers">Drip &amp; Sprayers</option>
                  <option value="soil_testing">Soil Testing</option>
                  <option value="transport_storage">Transport &amp; Storage</option>
                </select>
              </div>
            </div>

            <button type="submit" disabled={addingService} className="btn-primary sm:w-fit">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {addingService
                ? lang === 'te'
                  ? 'సేవ్ అవుతోంది...'
                  : 'Adding Service...'
                : lang === 'te'
                ? 'సేవను జోడించండి'
                : 'Add Service'}
            </button>
          </form>

          {/* Existing Dealer Services with Editable Daily Price + Crop + AI Enhance */}
          <div className="grid gap-4 md:grid-cols-2">
            {services.length === 0 ? (
              <p className="rounded-2xl border border-stone-200 bg-white p-6 text-sm text-stone-600 md:col-span-2">
                {lang === 'te'
                  ? 'మీరు ఇంకా సేవలను జోడించలేదు. పై ఫారమ్ ద్వారా మీ సేవను జోడించండి.'
                  : 'No services added yet. Use the form above to add your first service.'}
              </p>
            ) : (
              services.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#BECABC]/70 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex gap-4">
                    <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-[#F4F4F0]">
                      <img
                        src={s.image_url || '/images/tractor-field.jpg'}
                        alt={bi(s.name_en, s.name_te)}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      {editingServiceId === s.id ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            value={editSvcTitle}
                            onChange={(e) => setEditSvcTitle(e.target.value)}
                            aria-label="Edit service title"
                            className="min-h-9 flex-1 rounded-lg border border-[#167A3E] px-2.5 text-sm font-semibold"
                          />
                          <button
                            type="button"
                            disabled={busyServiceId === s.id}
                            onClick={() => handleSaveServiceEdit(s)}
                            aria-label="Save service title"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#167A3E] text-white hover:bg-[#005F2C]"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingServiceId(null)}
                            aria-label="Cancel edit"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-100"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate text-base font-bold text-stone-900">
                            {bi(s.name_en, s.name_te)}
                          </h3>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingServiceId(s.id);
                                setEditSvcTitle(bi(s.name_en, s.name_te) || s.name_en);
                              }}
                              aria-label="Edit service"
                              title="Edit service"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#BECABC] text-stone-800 hover:bg-[#F4F4F0]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={busyServiceId === s.id}
                              onClick={() => handleDeleteService(s)}
                              aria-label="Delete service"
                              title="Delete service"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                      <p className="mt-0.5 text-xs font-medium text-stone-600">
                        ₹{s.price_inr} / {bi(s.unit_en, s.unit_te)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {s.image_url && (
                          <>
                            <button
                              type="button"
                              onClick={() => setCropTarget({ type: 'existing-service', service: s })}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#BECABC] px-2.5 text-xs font-semibold text-stone-800 hover:bg-[#F4F4F0]"
                            >
                              <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                              Crop
                            </button>
                            <button
                              type="button"
                              disabled={busyServiceId === s.id}
                              onClick={() => handleEnhanceServiceImage(s)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#B7D7BF] bg-[#E9F4E6] px-2.5 text-xs font-semibold text-[#005F2C] hover:bg-[#D2EAD7] disabled:opacity-50"
                            >
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              AI Enhance
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Editable Daily Price + Charge Basis + Availability */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                    <input
                      type="number"
                      min={0}
                      aria-label={`Price for ${s.name_en}`}
                      value={editingPriceMap[s.id] ?? String(s.price_inr)}
                      onChange={(e) =>
                        setEditingPriceMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                      className="min-h-10 w-24 rounded-xl border border-stone-300 px-2.5 text-sm font-semibold"
                    />
                    <select
                      aria-label={`Charge basis for ${s.name_en}`}
                      value={editingUnitMap[s.id] ?? (s.unit_en === 'per acre' ? 'per acre' : 'per hour')}
                      onChange={(e) =>
                        setEditingUnitMap((prev) => ({
                          ...prev,
                          [s.id]: e.target.value as ChargeUnit,
                        }))
                      }
                      className="min-h-10 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-semibold"
                    >
                      <option value="per hour">Per Hour</option>
                      <option value="per acre">Per Acre</option>
                    </select>
                    <button
                      type="button"
                      disabled={busyServiceId === s.id}
                      onClick={() => handleSaveServicePrice(s)}
                      className="min-h-10 rounded-xl bg-[#167A3E] px-3.5 text-xs font-semibold text-white hover:bg-[#005F2C] disabled:opacity-50"
                    >
                      {lang === 'te' ? 'ధర సేవ్' : 'Save Price'}
                    </button>
                    <button
                      type="button"
                      disabled={busyServiceId === s.id}
                      onClick={() => toggleService(s)}
                      className={`ml-auto min-h-10 rounded-xl px-3.5 text-xs font-bold ${
                        s.is_available
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {s.is_available
                        ? lang === 'te'
                          ? 'అందుబాటులో'
                          : 'Available'
                        : lang === 'te'
                        ? 'నిలిపివేయబడింది'
                        : 'Paused'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {cropTarget && (
        <ImageCropEnhanceModal
          imageSrc={cropTarget.type === 'new-service' ? cropTarget.src : cropTarget.service.image_url || ''}
          onClose={() => setCropTarget(null)}
          onApply={async (cropped, ratioLabel) => {
            if (cropTarget.type === 'new-service') {
              if (svcPhoto) URL.revokeObjectURL(svcPhoto.previewUrl);
              setSvcPhoto(cropped);
              setCropTarget(null);
              setStatusMsg(`Service image cropped (${ratioLabel}).`);
            } else {
              const s = cropTarget.service;
              const uploadedUrl = await uploadImageToSupabase(cropped, 'services', 0);
              URL.revokeObjectURL(cropped.previewUrl);
              const { error: rpcErr } = await supabase.rpc('dealer_update_service', {
                p_service_id: s.id,
                p_image_url: uploadedUrl,
              });
              if (rpcErr) {
                await supabase.from('services').update({ image_url: uploadedUrl }).eq('id', s.id);
              }
              clearServicesCache();
              setCropTarget(null);
              setStatusMsg(`Service image cropped (${ratioLabel}) and live!`);
              await loadAll();
            }
          }}
        />
      )}
    </div>
  );
}
