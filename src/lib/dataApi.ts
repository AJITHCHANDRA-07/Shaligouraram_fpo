import { isSupabaseConfigured, supabase } from './supabase';
import {
  PLACEHOLDER_NOTICES,
  PLACEHOLDER_PRODUCTS,
  PLACEHOLDER_SERVICES,
  PLACEHOLDER_STORIES,
} from '../data/placeholders';
import type { FarmerStory, Notice, ProductCrop, Service, ServiceSlot } from '../types/database';

export async function fetchServices(): Promise<Service[]> {
  if (!isSupabaseConfigured) return PLACEHOLDER_SERVICES;
  const { data, error } = await supabase
    .from('services')
    .select('*, dealers(id, business_name_en, business_name_te, phone, village, is_active)')
    .order('sort_order', { ascending: true });
  if (error || !data || data.length === 0) return PLACEHOLDER_SERVICES;
  return data as Service[];
}

export async function fetchProductsCrops(): Promise<ProductCrop[]> {
  if (!isSupabaseConfigured) return PLACEHOLDER_PRODUCTS;
  const { data, error } = await supabase
    .from('products_crops')
    .select('*')
    .order('created_at', { ascending: true });
  if (error || !data || data.length === 0) return PLACEHOLDER_PRODUCTS;
  return data as ProductCrop[];
}

export async function fetchStories(): Promise<FarmerStory[]> {
  if (!isSupabaseConfigured) return PLACEHOLDER_STORIES;
  const { data, error } = await supabase
    .from('farmer_stories')
    .select('*')
    .eq('is_published', true)
    .order('created_at', { ascending: false });
  if (error || !data || data.length === 0) return PLACEHOLDER_STORIES;
  return data as FarmerStory[];
}

export async function fetchNotices(): Promise<Notice[]> {
  if (!isSupabaseConfigured) return PLACEHOLDER_NOTICES;
  const { data, error } = await supabase
    .from('notices')
    .select('*')
    .eq('is_published', true)
    .order('published_at', { ascending: false });
  if (error || !data || data.length === 0) return PLACEHOLDER_NOTICES;
  return data as Notice[];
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
