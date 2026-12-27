# Project Brief — Shaligouraram FPO

- **Organisation Name**: Shaligouraram FPO (`శాలిగౌరారం FPO`)
- **Location**: Shaligouraram Mandal, Nalgonda District, Telangana, India
- **Primary Users**: Farmer members mostly on low-cost Android phones (mobile-first, large touch targets, low bandwidth friendly).
- **Languages**: Bilingual Telugu (`te`) and English (`en`) throughout.
- **Tech Stack**: React + Vite + TypeScript, Tailwind CSS, Supabase (Auth Phone OTP, PostgreSQL + RLS, Storage), React Three Fiber (Home only), GSAP + Lenis (Home only).
- **Public Pages**: Home, About, Services, Products & Crops, Farmer Stories, Enquiry, Contact.
- **Farmer Pages**: Dashboard, Book a Service, My Bookings, My Enquiries, Notices, Profile.
- **Admin Pages**: Manage Farmers, Services, Slots, Bookings, Enquiries, Notices.
- **Core Rules**:
  - Zero invented statistics, testimonials, or prices — mark placeholders clearly (`[PLACEHOLDER]`).
  - 3D crop field & scroll animation on Home ONLY, with automatic photo fallback for slow devices / `prefers-reduced-motion`.
  - Dashboard has zero 3D.
  - Double-booking prevention via atomic Postgres RPC (`SELECT ... FOR UPDATE` on `service_slots`).
  - Server-side admin role verification via `public.is_admin()` in RLS.
  - Dynamic port when running dev server (`port: 0` / `--port 0` or OS-assigned free port).
