# CivicSolu — Apartment Maintenance & Complaint Management Platform

CivicSolu is a Rapido-inspired apartment maintenance and complaint management platform built with a **single FastAPI backend**, a **centralized Supabase PostgreSQL database** (Auth, Storage, Realtime, RLS), **one shared mobile application** (Resident Login & Service Provider Login in a single codebase), and **one main website** (public landing page + protected Administrator console).

## Repository Structure

```text
CivicSolu/
├── backend/                  # Common Python FastAPI service (/api/v1)
│   ├── app/
│   │   ├── core/             # Settings, JWT verifier, errors, rate limiter, DataStore
│   │   ├── dependencies/     # Verified identity & role dependencies
│   │   ├── routers/          # health, me, complaints, provider, admin
│   │   └── schemas/          # Pydantic v2 request/response contracts
│   ├── tests/                # Pytest security, concurrency & workflow suite
│   ├── .env.example
│   └── requirements.txt
├── mobile-app/               # Single React + Vite + Tailwind + Capacitor mobile app
│   ├── src/
│   │   ├── contexts/         # Unified Supabase Auth + server role verification
│   │   ├── hooks/            # Online/offline & Supabase Realtime sync
│   │   └── pages/            # Role select, Resident & Provider dashboards
│   ├── capacitor.config.ts
│   └── .env.example
├── main-website/             # Public landing page + protected Admin dashboard
│   ├── src/
│   │   ├── contexts/         # Admin-verified Auth context
│   │   ├── hooks/            # Admin Realtime sync
│   │   └── pages/            # LandingPage, AdminLoginPage, Admin console pages
│   └── .env.example
├── shared/                   # Shared design tokens, TypeScript contracts & UI components
├── Instruction.md
└── Professional_UI_Prompt.md
```

## Setup Instructions

### 1. Supabase Cloud Database & Auth
1. Open your **Supabase Cloud** project (`https://avqsxhleevmqagfxciyh.supabase.co`).
2. Ensure the CivicSolu schema, RLS policies, atomic RPC functions, private Storage bucket (`complaint-attachments`), Realtime publication, and seed records are applied in **Supabase Dashboard -> SQL Editor**.

### 2. FastAPI Backend
```powershell
cd backend
copy .env.example .env
# Edit backend/.env with SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SECRET_KEY (and SUPABASE_JWT_SECRET if HS256)

python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:get_default_app --factory --reload --port 8000
```
OpenAPI documentation is available at `http://localhost:8000/docs`.

### 3. Mobile Application (Resident & Service Provider)
```powershell
cd mobile-app
copy .env.example .env
# Edit mobile-app/.env with VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_BASE_URL

npm install
npm run dev
```
Runs at `http://localhost:5173`.

#### Optional Android Packaging (Capacitor)
```powershell
cd mobile-app
npm run build
npx cap sync android
npx cap open android
```

### 4. Main Website (Landing Page & Admin Console)
```powershell
cd main-website
copy .env.example .env
# Edit main-website/.env with VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_BASE_URL

npm install
npm run dev
```
Runs at `http://localhost:5174`.

## Verification Commands

- **Backend unit/integration tests & lint**:
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -m ruff check app tests
  .\.venv\Scripts\python.exe -m pytest -v
  ```
- **Mobile App lint & production build**:
  ```powershell
  cd mobile-app
  npm run lint
  npm run build
  ```
- **Main Website lint & production build**:
  ```powershell
  cd main-website
  npm run lint
  npm run build
  ```
