import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Droplets,
  Hammer,
  HardHat,
  Layers,
  Lock,
  Menu,
  ShieldCheck,
  Shirt,
  Sparkles,
  UserCheck,
  Users,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { StatusChip } from '@shared/components/StatusChip';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const APK_DOWNLOAD_PATH = '/downloads/civicsolu-app.apk';

const LIFECYCLE_STATES = [
  {
    status: 'pending' as const,
    title: '1. Resident submits request',
    desc: 'Validated membership, category & location stored centrally.',
  },
  {
    status: 'accepted' as const,
    title: '2. Exclusive provider acceptance',
    desc: 'First eligible technician claims the task atomically.',
  },
  {
    status: 'in_progress' as const,
    title: '3. Work underway on-site',
    desc: 'Assigned technician logs start and progress updates.',
  },
  {
    status: 'completed' as const,
    title: '4. Verified completion',
    desc: 'Resolution notes & audit trail synced across web & mobile.',
  },
];

const PROBLEMS = [
  {
    code: 'ERR_01',
    title: 'Duplicate Resident Reports',
    problem:
      'Shared building issues like lift faults or water outages trigger repeated calls across groups without a single source of truth.',
    solution:
      'Neighbours join existing shared issues with one tap while keeping every reporter updated on one central ticket.',
    Icon: Users,
  },
  {
    code: 'ERR_02',
    title: 'Uncoordinated Technician Dispatch',
    problem:
      'Manual handoffs leave multiple technicians arriving for the same job or urgent complaints sitting unclaimed.',
    solution:
      'Atomic server-side job claiming assigns one approved trade provider per ticket with automated escalation timers.',
    Icon: AlertTriangle,
  },
  {
    code: 'ERR_03',
    title: 'Missing Resolution Accountability',
    problem:
      'Without timestamped transitions or resident confirmation, completed work cannot be audited by property admins.',
    solution:
      'Every state change, photo attachment, and resident confirmation is recorded in a role-isolated audit trail.',
    Icon: Layers,
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    tag: 'REPORT',
    title: 'Verified Residents Submit',
    body: 'Authenticated residents log issues from the mobile app with category, apartment location, priority, and optional photos.',
    Icon: ClipboardCheck,
  },
  {
    step: '02',
    tag: 'ACCEPT',
    title: 'Exclusive Provider Claim',
    body: 'Approved providers in matching trades see pending requests immediately. Atomic server assignment prevents double-booking.',
    Icon: UserCheck,
  },
  {
    step: '03',
    tag: 'RESOLVE',
    title: 'Tracked Execution & Audit',
    body: 'Only the assigned technician can start and complete the task. Residents confirm resolution while admins see every transition.',
    Icon: CheckCircle2,
  },
];

const ASYMMETRIC_FEATURES = [
  {
    span: 'lg:col-span-7',
    tag: 'CONCURRENCY // LOCKED',
    title: 'Atomic Provider Claiming',
    desc: 'Eligible technicians in matching trades see pending requests immediately; server-side locking guarantees only one provider claims a job.',
    Icon: UserCheck,
    accent: true,
  },
  {
    span: 'lg:col-span-5',
    tag: 'SYNC // REAL-TIME',
    title: 'Cross-Platform Sync',
    desc: 'Status updates, push alerts, and announcements synchronize across the Flutter Android app and admin web console.',
    Icon: BellRing,
    accent: false,
  },
  {
    span: 'lg:col-span-5',
    tag: 'AUTOMATION // CRON',
    title: 'Preventive Maintenance',
    desc: 'Recurring building tasks such as tank cleaning and lift servicing generate scheduled work automatically.',
    Icon: CalendarClock,
    accent: false,
  },
  {
    span: 'lg:col-span-7',
    tag: 'SECURITY // POSTGRES RLS',
    title: 'Role-Isolated Access & Row Level Security',
    desc: 'Complaint details, unit numbers, and attachments are never exposed publicly—enforced by verified JWT auth, server-managed role tables, and PostgreSQL RLS.',
    Icon: Lock,
    accent: true,
  },
];

const SERVICES = [
  { name: 'Plumbing', desc: 'Leaks, drainage, valves & water supply', Icon: Droplets },
  { name: 'Electrical', desc: 'Switchgear, corridor lights & power faults', Icon: Zap },
  { name: 'Carpentry', desc: 'Doors, hinges, locks & fixtures', Icon: Hammer },
  { name: 'Housekeeping', desc: 'Common area sanitation & deep cleaning', Icon: Sparkles },
  { name: 'Elevator & Lift', desc: 'Lift sensors, doors & safety checks', Icon: ArrowUpDown },
  { name: 'Security & Intercom', desc: 'Gate access, CCTV & intercom units', Icon: ShieldCheck },
  { name: 'HVAC & Cooling', desc: 'Ventilation, ducts & exhaust units', Icon: Wind },
  { name: 'General Maintenance', desc: 'Painting & miscellaneous facility repairs', Icon: Wrench },
  { name: 'Laundry', desc: 'Wash, ironing, dry cleaning & utility pickup', Icon: Shirt },
  { name: 'Civil Services', desc: 'Masonry, tiling, waterproofing & plastering', Icon: HardHat },
];

const PROOF_METRICS = [
  {
    value: '10',
    label: 'Supported Service Trades',
    detail: 'Plumbing, Electrical, Carpentry, Housekeeping, Lift, Security, HVAC, General, Laundry, Civil',
  },
  {
    value: '04',
    label: 'Tracked Ticket States',
    detail: 'Pending -> Accepted -> In Progress -> Completed with timestamped audit logs',
  },
  {
    value: '03',
    label: 'Synchronized User Roles',
    detail: 'Verified Residents, Approved Service Providers, and Property Administrators',
  },
];

const NAV_LINKS = [
  { href: '#problem', label: 'Problem' },
  { href: '#how-it-works', label: 'Workflow' },
  { href: '#features', label: 'Features' },
  { href: '#services', label: 'Trades' },
  { href: '#governance', label: 'Proof' },
];

export const LandingPage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Hero staggered entrance
        gsap.from('.hero-stagger', {
          y: 28,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });

        gsap.from('.hero-visual', {
          y: 32,
          opacity: 0,
          duration: 0.75,
          delay: 0.16,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });

        // Section fade + rise (once)
        gsap.utils.toArray<HTMLElement>('.brutal-reveal-section').forEach((section) => {
          const items = section.querySelectorAll('.brutal-reveal-item');
          if (items.length === 0) return;
          gsap.from(items, {
            y: 30,
            opacity: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section,
              start: 'top 82%',
              once: true,
            },
          });
        });

        // How it works progress line (mobile/tablet non-pinned)
        const progressFill = containerRef.current?.querySelector('.how-progress-fill');
        const howSection = containerRef.current?.querySelector('#how-it-works');
        if (progressFill && howSection && window.innerWidth < 1024) {
          gsap.fromTo(
            progressFill,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: howSection,
                start: 'top 75%',
                end: 'bottom 55%',
                scrub: true,
              },
            }
          );
        }
      });

      // Desktop-only pin + scrubbed progress line for How It Works
      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        const howSection = containerRef.current?.querySelector('#how-it-works');
        const progressFill = containerRef.current?.querySelector('.how-progress-fill');
        if (howSection && progressFill) {
          gsap.fromTo(
            progressFill,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: howSection,
                start: 'top 14%',
                end: '+=420',
                pin: true,
                scrub: 0.4,
                anticipatePin: 1,
              },
            }
          );
        }
      });

      return () => mm.revert();
    },
    { scope: containerRef }
  );

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-[#FAFAF8] text-[#0F172A] flex flex-col overflow-x-hidden selection:bg-[#087F82] selection:text-white"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0F172A] focus:text-white focus:text-sm focus:font-bold"
      >
        Skip to main content
      </a>

      {/* 1. Sticky Navbar (gains white background + sharp border on scroll) */}
      <header
        className={`sticky top-0 z-40 transition-colors duration-200 ${
          scrolled
            ? 'bg-white/95 backdrop-blur border-b border-[#0F172A]'
            : 'bg-[#FAFAF8]/85 border-b border-slate-200/80'
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="CivicSolu Home">
            <CivicSoluLogo size="md" />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-xs font-mono uppercase tracking-[0.12em] text-slate-600"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-[#0F172A] transition-colors py-1"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href={APK_DOWNLOAD_PATH}
              download="CivicSolu.apk"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 border border-[#0F172A] bg-white hover:bg-[#F1F5F9] text-[#0F172A] text-xs font-mono font-bold uppercase tracking-wider transition-transform duration-150 hover:-translate-y-0.5"
            >
              <Download className="w-3.5 h-3.5 text-[#087F82]" aria-hidden="true" />
              <span>App (.apk)</span>
            </a>

            <Link
              to="/admin/login"
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-mono font-bold uppercase tracking-wider transition-transform duration-150 hover:-translate-y-0.5"
            >
              <span>Admin Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>

            <button
              type="button"
              className="md:hidden inline-flex items-center justify-center min-h-[40px] min-w-[40px] border border-[#0F172A] bg-white text-[#0F172A]"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="md:hidden bg-white border-t border-[#0F172A] px-4 py-3 space-y-1"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-[#0F172A] hover:bg-[#FAFAF8] border-b border-slate-200 last:border-b-0"
              >
                {item.label}
              </a>
            ))}
            <a
              href={APK_DOWNLOAD_PATH}
              download="CivicSolu.apk"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-[#087F82]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Android App (.apk)</span>
            </a>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {/* 2. Hero (Brutalist Light Theme, 12-Col Exposed Grid) */}
        <section className="border-b border-[#0F172A]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-28 grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-7">
              <div className="hero-stagger inline-flex items-center gap-2 border border-[#0F172A] bg-white px-3 py-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#087F82] shadow-[3px_3px_0_#0F172A]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>SYS // 01 — APARTMENT MAINTENANCE OPERATIONS</span>
              </div>

              <h1 className="hero-stagger text-4xl sm:text-5xl lg:text-[3.75rem] font-black text-[#0F172A] tracking-[-0.04em] leading-[1.0]">
                ACCOUNTABLE REPAIRS.
                <br />
                <span className="text-[#087F82]">ZERO DUPLICATE DISPATCH.</span>
              </h1>

              <p className="hero-stagger text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                CivicSolu connects verified apartment residents, approved maintenance technicians,
                and property administrators on one synchronized FastAPI and mobile platform.
              </p>

              <div className="hero-stagger flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-2 min-h-[48px] px-6 py-3 bg-[#087F82] hover:bg-[#066669] border border-[#0F172A] text-white text-sm font-mono font-bold uppercase tracking-wider shadow-[4px_4px_0_#0F172A] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <span>Open Admin Console</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <a
                  href={APK_DOWNLOAD_PATH}
                  download="CivicSolu.apk"
                  className="inline-flex items-center gap-2 min-h-[48px] px-5 py-3 bg-white hover:bg-slate-50 border border-[#0F172A] text-[#0F172A] text-sm font-mono font-bold uppercase tracking-wider shadow-[4px_4px_0_#0F172A] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <Download className="w-4 h-4 text-[#087F82]" aria-hidden="true" />
                  <span>Download App (.apk)</span>
                </a>

                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-1.5 min-h-[48px] px-3 py-3 text-xs font-mono font-bold uppercase tracking-wider text-slate-700 hover:text-[#087F82] underline underline-offset-4"
                >
                  <span>Explore Workflow</span>
                </a>
              </div>

              <div className="hero-stagger flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-mono text-slate-600">
                <span className="inline-flex items-center gap-2">
                  <img
                    src="/images/app-logo.png"
                    alt="CivicSolu Android App icon"
                    width={20}
                    height={20}
                    className="w-5 h-5 object-contain"
                  />
                  Android APK Ready (v1.0.0)
                </span>
                <span>•</span>
                <span>10 Approved Service Trades</span>
                <span>•</span>
                <span>PostgreSQL RLS Enforced</span>
              </div>
            </div>

            {/* Product Visual: Exposed Brutalist Frame */}
            <div className="lg:col-span-5">
              <div className="hero-visual bg-white border border-[#0F172A] shadow-[6px_6px_0_#0F172A] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#0F172A] pb-3">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#0F172A]">
                    LIVE TICKET LIFECYCLE
                  </span>
                  <span className="px-2 py-0.5 border border-[#087F82] text-[10px] font-mono font-bold uppercase text-[#087F82]">
                    REAL-TIME SYNC
                  </span>
                </div>

                <div className="relative h-36 border border-[#0F172A] overflow-hidden">
                  <img
                    src="/images/hero-bg.jpg"
                    alt="Apartment residential complex managed with CivicSolu"
                    className="w-full h-full object-cover grayscale contrast-125"
                    loading="eager"
                  />
                  <div className="absolute inset-0 bg-[#0F172A]/45 flex items-end justify-between p-3">
                    <div className="inline-flex items-center gap-1.5 bg-white border border-[#0F172A] px-2.5 py-1 text-[11px] font-mono font-bold text-[#0F172A]">
                      <Building2 className="w-3.5 h-3.5 text-[#087F82]" aria-hidden="true" />
                      <span>CIVICSOLU HEIGHTS</span>
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-slate-200 border border-slate-300">
                  {LIFECYCLE_STATES.map((item) => (
                    <div
                      key={item.status}
                      className="bg-white p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A]">{item.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{item.desc}</p>
                      </div>
                      <StatusChip status={item.status} compact />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. The Problem & How CivicSolu Solves It */}
        <section
          id="problem"
          className="brutal-reveal-section bg-white border-b border-[#0F172A] py-24 lg:py-32"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="brutal-reveal-item grid lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#087F82]">
                  [ 01 // THE OPERATIONAL GAP ]
                </p>
                <h2 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-[-0.03em] leading-tight">
                  Scattered complaint channels break maintenance accountability.
                </h2>
              </div>
              <p className="lg:col-span-5 text-base text-slate-600 leading-relaxed">
                Apartment operations stall when resident reports, technician assignments, and admin
                verification live in disconnected chats and spreadsheets.
              </p>
            </div>

            <div className="grid md:grid-cols-3 border border-[#0F172A] divide-y md:divide-y-0 md:divide-x divide-[#0F172A] bg-[#FAFAF8]">
              {PROBLEMS.map(({ code, title, problem, solution, Icon }) => (
                <article
                  key={code}
                  className="brutal-reveal-item p-6 sm:p-7 flex flex-col justify-between gap-6 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-slate-500">{code}</span>
                      <div className="w-9 h-9 border border-[#0F172A] bg-white text-[#087F82] flex items-center justify-center">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
                      {title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{problem}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-300">
                    <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#087F82] mb-1">
                      FIXED BY CIVICSOLU
                    </p>
                    <p className="text-sm text-[#0F172A] font-medium leading-relaxed">
                      {solution}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 4. How It Works (Scroll-Driven Progress Line, Pinned on Desktop Only) */}
        <section
          id="how-it-works"
          className="brutal-reveal-section bg-[#FAFAF8] border-b border-[#0F172A] py-24 lg:py-32"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="brutal-reveal-item grid lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#087F82]">
                  [ 02 // EXECUTION PIPELINE ]
                </p>
                <h2 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-[-0.03em]">
                  Three enforced steps from report to sign-off.
                </h2>
              </div>
              <p className="lg:col-span-5 text-base text-slate-600 leading-relaxed">
                Every stage is validated by the FastAPI backend and reflected live across mobile and
                admin screens.
              </p>
            </div>

            {/* Exposed brutalist scroll progress rail */}
            <div className="space-y-2">
              <div className="flex justify-between text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500">
                <span>01. REPORT</span>
                <span>02. ACCEPT</span>
                <span>03. RESOLVE</span>
              </div>
              <div
                className="relative h-2.5 w-full border border-[#0F172A] bg-white overflow-hidden"
                aria-hidden="true"
              >
                <div className="how-progress-fill h-full w-full bg-[#087F82] origin-left" />
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {WORKFLOW_STEPS.map(({ step, tag, title, body, Icon }) => (
                <article
                  key={step}
                  className="brutal-reveal-item bg-white border border-[#0F172A] shadow-[4px_4px_0_#0F172A] p-6 sm:p-7 space-y-4 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <span className="text-xs font-mono font-bold tracking-wider text-[#087F82]">
                      {step} // {tag}
                    </span>
                    <Icon className="w-5 h-5 text-[#0F172A]" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-extrabold text-[#0F172A] tracking-tight">{title}</h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Key Features (Asymmetric 12-Col Brutalist Grid) */}
        <section
          id="features"
          className="brutal-reveal-section bg-white border-b border-[#0F172A] py-24 lg:py-32"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="brutal-reveal-item max-w-2xl space-y-3">
              <p className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#087F82]">
                [ 03 // SYSTEM ARCHITECTURE ]
              </p>
              <h2 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-[-0.03em]">
                Engineered for multi-role apartment operations.
              </h2>
            </div>

            <div className="grid lg:grid-cols-12 gap-6">
              {ASYMMETRIC_FEATURES.map(({ span, tag, title, desc, Icon, accent }) => (
                <article
                  key={title}
                  className={`brutal-reveal-item ${span} border border-[#0F172A] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-transform duration-150 hover:-translate-y-0.5 ${
                    accent
                      ? 'bg-[#FAFAF8] shadow-[4px_4px_0_#087F82]'
                      : 'bg-white shadow-[4px_4px_0_#0F172A]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#087F82]">
                      {tag}
                    </span>
                    <div className="w-10 h-10 border border-[#0F172A] bg-white text-[#0F172A] flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-extrabold text-[#0F172A] tracking-tight">
                      {title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{desc}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Supported Trades Directory */}
        <section
          id="services"
          className="brutal-reveal-section bg-[#FAFAF8] border-b border-[#0F172A] py-24 lg:py-32"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="brutal-reveal-item grid lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#087F82]">
                  [ 04 // SUPPORTED TRADES ]
                </p>
                <h2 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-[-0.03em]">
                  10 maintenance categories routed by trade approval.
                </h2>
              </div>
              <p className="lg:col-span-5 text-base text-slate-600">
                Requests are routed strictly to service providers approved for that category within
                the same apartment complex.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 border border-[#0F172A] bg-white">
              {SERVICES.map(({ name, desc, Icon }, idx) => (
                <article
                  key={name}
                  className="brutal-reveal-item p-5 border-b border-r border-slate-300 space-y-2.5 transition-colors hover:bg-[#FAFAF8]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <Icon className="w-4 h-4 text-[#087F82]" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-extrabold text-[#0F172A]">{name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Impact & Proof (Real Data Only + Clear Placeholder) */}
        <section
          id="governance"
          className="brutal-reveal-section bg-white border-b border-[#0F172A] py-24 lg:py-32"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="brutal-reveal-item max-w-2xl space-y-3">
              <p className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#087F82]">
                [ 05 // VERIFIED PLATFORM FACTS ]
              </p>
              <h2 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-[-0.03em]">
                Built on verifiable role isolation and auditability.
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {PROOF_METRICS.map((m) => (
                <div
                  key={m.label}
                  className="brutal-reveal-item bg-[#FAFAF8] border border-[#0F172A] p-6 space-y-2"
                >
                  <div className="text-4xl sm:text-5xl font-black font-mono text-[#0F172A] tabular-nums">
                    {m.value}
                  </div>
                  <p className="text-sm font-extrabold uppercase tracking-wide text-[#087F82]">
                    {m.label}
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">{m.detail}</p>
                </div>
              ))}
            </div>

            <div className="brutal-reveal-item border border-dashed border-slate-400 bg-[#FAFAF8] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500">
                  [ PLACEHOLDER // PRODUCTION TELEMETRY &amp; TESTIMONIALS ]
                </span>
                <p className="text-sm text-slate-600">
                  Live resolution-time averages and resident testimonials will appear here once
                  building telemetry is connected.
                </p>
              </div>
              <span className="shrink-0 px-2.5 py-1 border border-slate-400 text-[11px] font-mono font-bold uppercase text-slate-600">
                NO SYNTHETIC STATS
              </span>
            </div>
          </div>
        </section>

        {/* 7. Final Call to Action */}
        <section className="brutal-reveal-section bg-[#FAFAF8] py-24 lg:py-32">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="brutal-reveal-item bg-white border-2 border-[#0F172A] shadow-[8px_8px_0_#0F172A] p-8 sm:p-12 grid lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#087F82]">
                  [ 06 // DEPLOY &amp; MANAGE ]
                </p>
                <h2 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-[-0.03em]">
                  Start managing your complex today.
                </h2>
                <p className="text-base text-slate-600 leading-relaxed">
                  Administrators sign in via the web console; residents and service providers run
                  the Android mobile app.
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-2 min-h-[48px] px-6 py-3 bg-[#087F82] hover:bg-[#066669] border border-[#0F172A] text-white text-sm font-mono font-bold uppercase tracking-wider shadow-[4px_4px_0_#0F172A] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <span>Admin Sign In</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <a
                  href={APK_DOWNLOAD_PATH}
                  download="CivicSolu.apk"
                  className="inline-flex items-center gap-2 min-h-[48px] px-5 py-3 bg-[#FAFAF8] hover:bg-white border border-[#0F172A] text-[#0F172A] text-sm font-mono font-bold uppercase tracking-wider shadow-[4px_4px_0_#0F172A] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <Download className="w-4 h-4 text-[#087F82]" aria-hidden="true" />
                  <span>Download APK</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 8. Footer */}
      <footer className="bg-white border-t border-[#0F172A] py-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          <CivicSoluLogo size="sm" showTagline />
          <div className="flex flex-wrap items-center justify-center gap-5 font-mono uppercase tracking-wider">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-[#0F172A] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </div>
          <p className="font-mono">CivicSolu &mdash; Apartment Maintenance Platform</p>
        </div>
      </footer>
    </div>
  );
};
