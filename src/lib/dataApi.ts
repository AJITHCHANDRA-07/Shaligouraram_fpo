import { isSupabaseConfigured, supabase } from './supabase';
import {
  PLACEHOLDER_NOTICES,
  PLACEHOLDER_PRODUCTS,
  PLACEHOLDER_SERVICES,
  PLACEHOLDER_STORIES,
} from '../data/placeholders';
import type { FarmerStory, Notice, ProductCrop, Service, ServiceSlot } from '../types/database';

let cachedServices: Service[] | null = null;
let cachedProducts: ProductCrop[] | null = null;
let cachedStories: FarmerStory[] | null = null;
let cachedNotices: Notice[] | null = null;

export async function fetchServices(): Promise<Service[]> {
  if (cachedServices) return cachedServices;
  if (!isSupabaseConfigured) return PLACEHOLDER_SERVICES;
  const { data, error } = await supabase
    .from('services')
    .select('*, dealers(id, business_name_en, business_name_te, phone, village, is_active)')
    .order('sort_order', { ascending: true });
  if (error || !data || data.length === 0) return PLACEHOLDER_SERVICES;
  cachedServices = data as Service[];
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
