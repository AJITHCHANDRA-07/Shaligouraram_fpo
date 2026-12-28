export type Language = 'te' | 'en';

export type BookingStatus = 'Requested' | 'Approved' | 'Rejected' | 'Completed' | 'Cancelled';
export type EnquiryStatus = 'New' | 'In Progress' | 'Resolved';
export type ServiceCategory =
  | 'machinery'
  | 'drone'
  | 'sprayer_drip'
  | 'inputs'
  | 'soil_testing'
  | 'crop_advice'
  | 'produce_selling'
  | 'transport_storage';

export interface Profile {
  id: string;
  phone: string;
  full_name: string | null;
  village: string | null;
  mandal: string | null;
  district: string | null;
  land_acres: number | null;
  primary_crops: string[];
  preferred_language: Language;
  role: 'farmer' | 'dealer' | 'admin';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Dealer {
  id: string;
  owner_id: string;
  business_name_en: string;
  business_name_te: string;
  service_category: ServiceCategory;
  phone: string;
  village: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DealerDriver {
  id: string;
  dealer_id: string;
  driver_name: string;
  whatsapp_phone: string;
  license_no: string | null;
  aadhar_number: string | null;
  email: string | null;
  vehicle_no: string | null;
  is_available: boolean;
  created_at: string;
}

export interface Service {
  id: string;
  dealer_id: string | null;
  slug: string;
  category: ServiceCategory;
  name_en: string;
  name_te: string;
  description_en: string;
  description_te: string;
  price_inr: number;
  unit_en: string;
  unit_te: string;
  required_docs_en: string[];
  required_docs_te: string[];
  image_url?: string | null;
  is_available: boolean;
  is_placeholder: boolean;
  sort_order: number;
  dealers?: Pick<Dealer, 'id' | 'business_name_en' | 'business_name_te' | 'phone' | 'village' | 'is_active'>;
}

export interface ServiceSlot {
  id: string;
  service_id: string;
  dealer_id: string | null;
  slot_date: string;
  time_window: 'morning' | 'afternoon' | 'full_day';
  label_en: string;
  label_te: string;
  max_capacity: number;
  booked_count: number;
  is_blocked: boolean;
}

export interface Booking {
  id: string;
  booking_code: string;
  farmer_id: string;
  dealer_id: string | null;
  assigned_driver_id: string | null;
  whatsapp_sent_at: string | null;
  service_id: string;
  slot_id: string;
  quantity: number;
  unit_price_snapshot: number;
  estimated_total: number;
  farmer_phone?: string | null;
  village?: string | null;
  land_acres?: number | null;
  notes: string | null;
  status: BookingStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
  services?: Service;
  service_slots?: ServiceSlot;
  profiles?: Pick<Profile, 'full_name' | 'phone' | 'village'>;
  dealer_drivers?: Pick<DealerDriver, 'id' | 'driver_name' | 'whatsapp_phone' | 'vehicle_no'>;
}

export interface ProductCrop {
  id: string;
  type: 'input_product' | 'fpo_crop';
  name_en: string;
  name_te: string;
  description_en: string;
  description_te: string;
  season_en: string;
  season_te: string;
  price_note_en: string;
  price_note_te: string;
  is_available: boolean;
  is_placeholder: boolean;
}

export interface FarmerStory {
  id: string;
  farmer_name_en: string;
  farmer_name_te: string;
  village_en: string;
  village_te: string;
  crop_en: string;
  crop_te: string;
  story_en: string;
  story_te: string;
  is_published: boolean;
  is_placeholder: boolean;
}

export interface Enquiry {
  id: string;
  farmer_id: string | null;
  name: string;
  phone: string;
  village: string | null;
  topic: string;
  message: string;
  status: EnquiryStatus;
  admin_reply: string | null;
  created_at: string;
  updated_at: string;
}

export interface Notice {
  id: string;
  title_en: string;
  title_te: string;
  body_en: string;
  body_te: string;
  priority: 'normal' | 'urgent';
  is_published: boolean;
  published_at: string;
}

export interface HomeSlide {
  id: string;
  image_url: string;
  caption_en: string;
  caption_te: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
}
