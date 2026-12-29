import { isSupabaseConfigured, supabase } from './supabase';
import {
  PLACEHOLDER_NOTICES,
  PLACEHOLDER_PRODUCTS,
  PLACEHOLDER_SERVICES,
  PLACEHOLDER_SLIDES,
  PLACEHOLDER_STORIES,
} from '../data/placeholders';
import type { FarmerStory, HomeSlide, Notice, ProductCrop, Service, ServiceSlot } from '../types/database';

let cachedServices: Service[] | null = null;
let cachedProducts: ProductCrop[] | null = null;
let cachedStories: FarmerStory[] | null = null;
let cachedNotices: Notice[] | null = null;
let cachedSlides: HomeSlide[] | null = null;
let cachedAdminBookings: unknown[] | null = null;
let cachedAdminDealers: unknown[] | null = null;

function readLocal<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const preloadedUrls = new Set<string>();

export function preloadImages(urls: (string | null | undefined)[]) {
  if (typeof window === 'undefined') return;
  urls.forEach((url) => {
    if (!url || preloadedUrls.has(url)) return;
    preloadedUrls.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  });
}

export function getInstantServices(): Service[] {
  if (cachedServices) return cachedServices;
  const local = readLocal<Service[]>('sg_cache_services');
  if (local && local.length > 0) {
    cachedServices = local;
    return local;
  }
  return PLACEHOLDER_SERVICES;
}

export function getInstantHomeSlides(): HomeSlide[] {
  if (cachedSlides !== null) return cachedSlides;
  const local = readLocal<HomeSlide[]>('sg_cache_slides');
  if (Array.isArray(local)) {
    cachedSlides = local;
    return local;
  }
  return isSupabaseConfigured ? [] : PLACEHOLDER_SLIDES;
}

export function setInstantHomeSlides(rows: HomeSlide[]) {
  cachedSlides = rows;
  // Cache all slides in localStorage for 0ms instant render on reload; if >5MB quota, keep first 15 slides
  try {
    localStorage.setItem('sg_cache_slides', JSON.stringify(rows));
  } catch {
    try {
      localStorage.setItem('sg_cache_slides', JSON.stringify(rows.slice(0, 15)));
    } catch {
      const lightweight = rows.filter((r) => !r.image_url.startsWith('data:'));
      writeLocal('sg_cache_slides', lightweight);
    }
  }
  preloadImages(rows.map((s) => s.image_url));
}

export function getInstantAdminBookings<T>(): T[] {
  if (cachedAdminBookings) return cachedAdminBookings as T[];
  const local = readLocal<T[]>('sg_cache_admin_bookings');
  if (local) {
    cachedAdminBookings = local;
    return local;
  }
  return [];
}

export function setInstantAdminBookings<T>(rows: T[]) {
  cachedAdminBookings = rows;
  writeLocal('sg_cache_admin_bookings', rows);
}

export function getInstantAdminDealers<T>(): T[] {
  if (cachedAdminDealers) return cachedAdminDealers as T[];
  const local = readLocal<T[]>('sg_cache_admin_dealers');
  if (local) {
    cachedAdminDealers = local;
    return local;
  }
  return [];
}

export function setInstantAdminDealers<T>(rows: T[]) {
  cachedAdminDealers = rows;
  writeLocal('sg_cache_admin_dealers', rows);
}

export function clearServicesCache() {
  cachedServices = null;
  try {
    localStorage.removeItem('sg_cache_services');
  } catch {
    // Ignore
  }
}

export function clearSlidesCache() {
  cachedSlides = null;
  try {
    localStorage.removeItem('sg_cache_slides');
  } catch {
    // Ignore
  }
}

export async function fetchHomeSlides(): Promise<HomeSlide[]> {
  if (!isSupabaseConfigured) return PLACEHOLDER_SLIDES;
  const { data, error } = await supabase
    .from('home_slides')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .range(0, 999);
  if (error || !Array.isArray(data)) {
    return cachedSlides ?? [];
  }
  const rows = data as HomeSlide[];
  setInstantHomeSlides(rows);
  return rows;
}

export async function fetchServices(): Promise<Service[]> {
  if (cachedServices) return cachedServices;
  if (!isSupabaseConfigured) return PLACEHOLDER_SERVICES;
  const { data, error } = await supabase
    .from('services')
    .select('*, dealers(id, business_name_en, business_name_te, phone, village, is_active)')
    .order('sort_order', { ascending: true });
  if (error || !data || data.length === 0) return getInstantServices();
  cachedServices = data as Service[];
  writeLocal('sg_cache_services', cachedServices);
  preloadImages(cachedServices.map((s) => s.image_url));
  return cachedServices;
}

export async function fetchProductsCrops(): Promise<ProductCrop[]> {
  if (cachedProducts) return cachedProducts;
  if (!isSupabaseConfigured) return PLACEHOLDER_PRODUCTS;
  const { data, error } = await supabase
    .from('products_crops')
    .select('*')
    .order('created_at', { ascending: true });
  if (error || !data || data.length === 0) return PLACEHOLDER_PRODUCTS;
  cachedProducts = data as ProductCrop[];
  return cachedProducts;
}

export async function fetchStories(): Promise<FarmerStory[]> {
  if (cachedStories) return cachedStories;
  if (!isSupabaseConfigured) return PLACEHOLDER_STORIES;
  const { data, error } = await supabase
    .from('farmer_stories')
    .select('*')
    .eq('is_published', true)
    .order('created_at', { ascending: false });
  if (error || !data || data.length === 0) return PLACEHOLDER_STORIES;
  cachedStories = data as FarmerStory[];
  return cachedStories;
}

export async function fetchNotices(): Promise<Notice[]> {
  if (cachedNotices) return cachedNotices;
  if (!isSupabaseConfigured) return PLACEHOLDER_NOTICES;
  const { data, error } = await supabase
    .from('notices')
    .select('*')
    .eq('is_published', true)
    .order('published_at', { ascending: false });
  if (error || !data || data.length === 0) return PLACEHOLDER_NOTICES;
  cachedNotices = data as Notice[];
  return cachedNotices;
}

export async function fetchServiceSlots(serviceId: string): Promise<ServiceSlot[]> {
  if (!isSupabaseConfigured) return [];
  const today = new Date().toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('service_slots')
    .select('*')
    .eq('service_id', serviceId)
    .gte('slot_date', today)
    .order('slot_date', { ascending: true });
  if (error || !data) return [];
  return data as ServiceSlot[];
}
