import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { ActionButton } from '@shared/components/StateViews';
import { useAdminAuth } from '../contexts/AuthContext';

export const ManagerStatusPage: React.FC = () => {
  const { user, refreshProfile, signOut } = useAdminAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);

  const status = user?.manager_approval_status ?? 'pending';
  const aptInactive = user?.apartment ? !user.apartment.is_active : true;

  const handleCheckAgain = async () => {
    setChecking(true);
    try {
      const updated = await refreshProfile();
      if (updated?.manager_approval_status === 'approved' && updated.apartment?.is_active) {
        navigate('/manager/dashboard', { replace: true });
      }
    } finally {
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/manager/login', { replace: true });
  };

  const config =
    status === 'rejected'
      ? {
          title: 'Registration Request Rejected',
          desc: 'Your Apartment Manager request was rejected by the Super Admin. Contact platform support for assistance.',
          badge: 'Rejected',
          badgeCls: 'bg-red-50 text-red-700 border-red-200',
          Icon: XCircle,
        }
      : status === 'suspended'
        ? {
            title: 'Apartment Manager Access Suspended',
            desc: 'Your manager account is currently suspended. Console features are disabled until reactivated by a Super Admin.',
            badge: 'Suspended',
            badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
            Icon: ShieldAlert,
          }
        : status === 'approved' && aptInactive
          ? {
              title: 'Apartment Currently Inactive',
              desc: 'Your assigned apartment complex has been deactivated by the Super Admin. Console access is paused.',
              badge: 'Apartment Inactive',
              badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
              Icon: ShieldAlert,
            }
          : {
              title: 'Awaiting Super Admin Approval',
              desc: 'Your Apartment Manager request has been sent to the Super Admin. Once approved, your apartment will be activated and all management features will unlock.',
              badge: 'Pending Approval',
              badgeCls: 'bg-teal-50 text-[#087F82] border-teal-200',
              Icon: Clock,
            };

  const Icon = config.Icon;

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <CivicSoluLogo size="md" />
        </div>

        <div className="bg-white border border-slate-200 rounded-[14px] p-7 shadow-sm space-y-5 text-center">
          <div className="w-12 h-12 rounded-[12px] bg-[#F5F7FA] border border-slate-200 text-[#087F82] flex items-center justify-center mx-auto">
            <Icon className="w-6 h-6" aria-hidden />
          </div>

          <div className="space-y-2">
            <span
              className={`inline-block px-3 py-1 rounded-[8px] border text-xs font-semibold ${config.badgeCls}`}
            >
              {config.badge}
            </span>
            <h1 className="text-xl font-bold text-[#14243A]">{config.title}</h1>
            <p className="text-sm text-slate-600 leading-relaxed">{config.desc}</p>
          </div>

          {user?.apartment && (
            <div className="bg-[#F5F7FA] border border-slate-200 rounded-[10px] p-3 text-left text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Manager:</span>
                <span className="font-semibold text-[#14243A]">{user.full_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Apartment:</span>
                <span className="font-semibold text-[#14243A]">
                  {user.apartment.name} ({user.apartment.code})
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            <ActionButton onClick={handleCheckAgain} loading={checking} fullWidth>
              <RefreshCw className="w-4 h-4" aria-hidden />
              Refresh Approval Status
            </ActionButton>
            <ActionButton variant="secondary" onClick={handleSignOut} fullWidth>
              Sign Out
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};
