# Shaligouraram FPO (`శాలిగౌరారం FPO`)

A bilingual (**Telugu & English**) web platform built for **Shaligouraram Farmer Producer Organisation** in Shaligouraram Mandal, Nalgonda District, Telangana. Designed specifically for farmer members using low-cost Android phones, with large touch targets, low-bandwidth fallbacks, and real-time service booking.

---

## Vision

To give every farmer member in Shaligouraram Mandal direct, transparent, and timely access to farm machinery, agri-drones, crop advisory, and cooperative market services—removing middlemen and manual scheduling delays.

## About the Platform

Shaligouraram FPO connects **three roles** in one unified system:

1. **Farmer Members**
   - Browse services, seasonal crops/inputs, and FPO notices in Telugu or English.
   - Scan a service **QR code** (from a tractor, drone, or FPO poster) to open that service directly.
   - Log in with **Mobile OTP**, pick an available date and time slot (with database-level double-booking prevention), and receive a unique Booking ID (`SG-YYYY-NNNNN`).
   - Track booking status (`Requested`, `Approved`, `Rejected` with reason, `Completed`, `Cancelled`) in real time.

2. **Verified Service Dealers (Tractor, Drone, etc.)**
   - Apply with business name, mobile number, village, and service category.
   - Activated only after **FPO Staff Admin verification**.
   - Manage drivers and dispatch jobs to field drivers in **one tap via WhatsApp** with farmer phone, village, date, slot, and quantity pre-filled.

3. **FPO Staff Admins (1–2 Authorised Staff)**
   - Approve or reject dealer applications.
   - Manage services, pricing, time-window slots, farmer accounts, enquiries, and bilingual notices.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, `qrcode.react`
- **Home 3D & Motion**: React Three Fiber + GSAP + Lenis (Home page only, with automatic HD photo fallback for low-end devices and `prefers-reduced-motion`)
- **Backend & Security**: Supabase (PostgreSQL, Row Level Security, Atomic Booking RPCs, Phone OTP Auth, Realtime, Storage)

---

## Project Structure

```text
├── public/images/          # Naturalistic HD field & operation photography
├── supabase/
│   ├── schema.sql          # Tables, enums, constraints, indexes
│   ├── rls.sql             # Row Level Security & table grants
│   ├── functions.sql       # Atomic create_booking, cancel_booking & dispatch RPCs
│   └── seed.sql            # Initial services & 7-day slots
└── src/
    ├── pages/public/       # Home, About, Services (+ /services/:slug QR route), Products, Stories, Enquiry, Contact
    ├── pages/auth/         # Mobile OTP Login (Farmer / Dealer / Admin tabs)
    ├── pages/farmer/       # Dashboard, Book Service, My Bookings, My Enquiries, Notices, Profile
    ├── pages/dealer/       # Dealer Portal, Driver Management & 1-Tap WhatsApp Dispatch
    └── pages/admin/        # Staff Admin Panel (Bookings, Dealers, Services, Slots, Farmers, Enquiries, Notices)
```

---

## Quick Setup

1. **Install dependencies**
   ```powershell
   npm install
   ```
2. **Configure environment**
   - Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from **Supabase Dashboard → Project Settings → API**.
3. **Initialize Supabase Database**
   - Run `supabase/schema.sql` → `supabase/rls.sql` → `supabase/functions.sql` → `supabase/seed.sql` in **Supabase SQL Editor**.
   - Enable **Phone** in **Authentication → Providers → Phone** (and add Test Phone Numbers for development).
4. **Run locally (dynamic free port)**
   ```powershell
   npm run dev
   ```
