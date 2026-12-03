import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  Hammer,
  HardHat,
  Lock,
  ShieldCheck,
  Shirt,
  Sparkles,
  UserCheck,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { StatusChip } from '@shared/components/StatusChip';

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

export const LandingPage: React.FC = () => {
  return (
    <div
      className="min-h-screen bg-[#F5F7FA] text-[#0F172A] flex flex-col bg-cover bg-center bg-fixed"
      style={{ backgroundImage: "url('/images/hero-bg.jpg')" }}
    >
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="CivicSolu Home">
            <CivicSoluLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-[#14243A] transition-colors">
              How It Works
            </a>
            <a href="#services" className="hover:text-[#14243A] transition-colors">
              Services
            </a>
            <a href="#governance" className="hover:text-[#14243A] transition-colors">
              Access &amp; Security
            </a>
          </nav>

          <Link
            to="/admin/login"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[12px] bg-[#14243A] hover:bg-[#1C314D] text-white text-sm font-semibold transition-colors shadow-sm"
          >
            Admin Sign In
            <ArrowRight className="w-4 h-4" aria-hidden />
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="bg-[#14243A]/75 border-b border-white/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-[10px] bg-white/95 border border-white/30 px-3 py-1.5 text-xs font-semibold text-[#087F82]">
                <ShieldCheck className="w-4 h-4" aria-hidden />
                Unified Apartment Maintenance Operations
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.12]">
                Fast, accountable maintenance from resident report to verified resolution.
              </h1>

              <p className="text-base sm:text-lg text-slate-100 leading-relaxed max-w-2xl">
                CivicSolu connects verified apartment residents, approved maintenance technicians,
                and property administrators on one synchronized platform—eliminating duplicate
                dispatches and untracked repairs.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#087F82] hover:bg-[#066669] text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  Open Admin Console
                  <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[12px] bg-white hover:bg-slate-50 border border-slate-300 text-[#14243A] text-sm font-semibold transition-colors"
                >
                  Explore Workflow
                </a>
              </div>
            </div>

            {/* Clean Illustrative Workflow Preview Card (non-PII, architectural demonstration) */}
            <div className="lg:col-span-5">
              <div className="bg-[#F5F7FA] border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Ticket Lifecycle States
                  </span>
                  <span className="text-xs font-medium text-[#087F82]">Real-time Sync</span>
                </div>

                <div className="space-y-3">
                  {[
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
                  ].map((item) => (
                    <div
                      key={item.status}
                      className="bg-white border border-slate-200 rounded-[12px] p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#14243A]">{item.title}</p>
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

        {/* How It Works */}
        <section id="how-it-works" className="bg-[#F5F7FA]/92">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#14243A] tracking-tight">
              How CivicSolu works
            </h2>
            <p className="mt-2 text-slate-600">
              A structured three-stage workflow across one shared mobile application and one
              administrative console.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                step: '01 · Report',
                title: 'Verified Residents Submit',
                body: 'Authenticated residents log issues from the mobile app with category, apartment location, priority, and optional photos.',
                Icon: ClipboardCheck,
              },
              {
                step: '02 · Accept',
                title: 'Exclusive Provider Claim',
                body: 'Approved providers in matching trades see pending requests immediately. Atomic server assignment prevents double-booking.',
                Icon: UserCheck,
              },
              {
                step: '03 · Resolve',
                title: 'Tracked Execution & Audit',
                body: 'Only the assigned technician can start and complete the task. Residents and admins see every timestamped transition.',
                Icon: CheckCircle2,
              },
            ].map(({ step, title, body, Icon }) => (
              <div
                key={step}
                className="bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#087F82]">
                    {step}
                  </span>
                  <div className="w-10 h-10 rounded-[10px] bg-[#E6F4F4] text-[#087F82] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden />
                  </div>
                </div>
                <h3 className="text-lg font-bold text-[#14243A]">{title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
          </div>
        </section>

        {/* Service Categories */}
        <section id="services" className="bg-white/95 border-y border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#14243A] tracking-tight">
                Supported maintenance categories
              </h2>
              <p className="mt-2 text-slate-600">
                Requests are routed strictly to service providers approved for the corresponding
                trade within the same apartment complex.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {SERVICES.map(({ name, desc, Icon }) => (
                <div
                  key={name}
                  className="bg-[#F5F7FA] border border-slate-200 rounded-[12px] p-5 space-y-2"
                >
                  <div className="w-10 h-10 rounded-[10px] bg-white border border-slate-200 text-[#087F82] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden />
                  </div>
                  <h3 className="text-base font-bold text-[#14243A]">{name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Governance & Privacy */}
        <section id="governance" className="bg-[#F5F7FA]/92">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="bg-[#14243A] text-white rounded-[14px] p-8 sm:p-10 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-200">
                <Lock className="w-4 h-4" aria-hidden />
                Protected Complaint Visibility
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Resident privacy and role isolation by design
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                Complaint details, unit numbers, and attachments are never exposed publicly. Access
                is enforced through verified JWT authentication, server-managed role tables, and
                PostgreSQL Row Level Security across one shared FastAPI service.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#087F82] hover:bg-[#066669] text-white text-sm font-semibold transition-colors"
              >
                Sign In to Admin Dashboard
                <ArrowRight className="w-4 h-4" aria-hidden />
              </Link>
            </div>
          </div>
          </div>
        </section>
      </main>

      <footer className="bg-white/95 border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <CivicSoluLogo size="sm" />
          <p>CivicSolu &mdash; Apartment Maintenance &amp; Complaint Management Platform</p>
        </div>
      </footer>
    </div>
  );
};
