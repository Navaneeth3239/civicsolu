import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, LogOut, Mail, Phone, ShieldCheck, Star } from 'lucide-react';
import { ActionButton } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { useAuth } from '../../contexts/AuthContext';

export const ProfilePage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    navigate('/role-select', { replace: true });
  };

  if (!user) return null;

  return (
    <MobileLayout title="Account & Profile" unreadCount={unreadCount}>
      <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#14243A]">{user.full_name}</h2>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#087F82]">
              {user.role === 'resident' ? 'Verified Resident' : 'Approved Service Provider'}
            </p>
          </div>
          <ShieldCheck className="w-6 h-6 text-[#087F82]" aria-hidden />
        </div>

        <dl className="space-y-2.5 pt-2 border-t border-slate-100 text-sm">
          <div className="flex items-center gap-2.5 text-slate-700">
            <Mail className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
            <dd className="truncate">{user.email}</dd>
          </div>
          {user.phone && (
            <div className="flex items-center gap-2.5 text-slate-700">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
              <dd>{user.phone}</dd>
            </div>
          )}
          <div className="flex items-center gap-2.5 text-slate-700">
            <Building2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
            <dd>
              {user.apartment.name}
              {user.unit ? ` · ${user.unit.block_name}, Unit ${user.unit.unit_number}` : ''}
            </dd>
          </div>
        </dl>

        {user.role === 'service_provider' && (
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-[10px] px-3 py-2.5">
              <span className="text-xs font-semibold text-slate-600">Service Rating</span>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#14243A] tabular-nums">
                <Star className="w-4 h-4 fill-amber-400 text-amber-500" aria-hidden />
                {user.average_rating ? `${user.average_rating.toFixed(1)} / 5` : 'No ratings yet'}
                {user.rating_count ? (
                  <span className="text-xs font-normal text-slate-500">({user.rating_count})</span>
                ) : null}
              </span>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Authorized Categories
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {user.eligible_categories.map((cat) => (
                  <span
                    key={cat.id}
                    className="text-xs font-medium bg-slate-100 border border-slate-200 rounded-[8px] px-2.5 py-1 text-[#14243A]"
                  >
                    {cat.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <ActionButton
        variant="secondary"
        fullWidth
        loading={signingOut}
        onClick={handleSignOut}
        className="text-red-700 border-red-200 hover:bg-red-50"
      >
        <LogOut className="w-4 h-4" aria-hidden />
        Sign Out
      </ActionButton>
    </MobileLayout>
  );
};
