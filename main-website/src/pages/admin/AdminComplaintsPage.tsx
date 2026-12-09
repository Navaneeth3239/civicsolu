import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, MapPin, Search, User, UserCheck, X } from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { RatingStars } from '@shared/components/RatingStars';
import { StatusChip } from '@shared/components/StatusChip';
import { StatusTimeline } from '@shared/components/StatusTimeline';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import type { ComplaintStatus } from '@shared/types/api';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

export const AdminComplaintsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('highlight'));
  const [reportMonth, setReportMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleDownloadReport = async () => {
    setExportError(null);
    setExporting(true);
    try {
      await adminApi.downloadMonthlyComplaintsExcel(reportMonth);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to download Excel report.');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
    const hl = searchParams.get('highlight');
    if (hl) setSelectedId(hl);
  }, [searchParams]);

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => adminApi.getCategories(),
  });

  const complaintsQuery = useQuery({
    queryKey: ['admin', 'complaints', statusFilter, categoryFilter, search, page],
    queryFn: () =>
      adminApi.getComplaints({
        status: statusFilter || undefined,
        category_id: categoryFilter || undefined,
        search: search.trim() || undefined,
        page,
        page_size: 15,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'complaint-detail', selectedId],
    queryFn: () => adminApi.getComplaintDetail(selectedId!),
    enabled: Boolean(selectedId),
  });

  const items = complaintsQuery.data?.items ?? [];

  return (
    <AdminLayout title="Complaint Monitor">
      {/* Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by code, title, or location..."
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value as ComplaintStatus | '');
          }}
          aria-label="Filter by status"
          className="min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 bg-white text-sm"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
          aria-label="Filter by category"
          className="min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 bg-white text-sm"
        >
          <option value="">All Categories</option>
          {categoriesQuery.data?.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
          <label htmlFor="report-month" className="text-xs font-semibold text-slate-600 whitespace-nowrap">
            Monthly Excel
          </label>
          <input
            id="report-month"
            type="month"
            value={reportMonth}
            onChange={(e) => setReportMonth(e.target.value)}
            aria-label="Select report month"
            className="min-h-[44px] px-3 py-2 rounded-[10px] border border-slate-300 bg-white text-sm tabular-nums"
          />
          <ActionButton
            type="button"
            loading={exporting}
            disabled={!reportMonth}
            onClick={handleDownloadReport}
          >
            <Download className="w-4 h-4" aria-hidden />
            {exporting ? 'Exporting...' : 'Download Excel (.xlsx)'}
          </ActionButton>
        </div>
      </section>

      {exportError && <ErrorState message={exportError} />}

      {complaintsQuery.isLoading ? (
        <SkeletonCard count={3} />
      ) : complaintsQuery.isError ? (
        <ErrorState
          message={complaintsQuery.error.message}
          onRetry={() => complaintsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching complaints"
          description="Adjust your search or filters to view maintenance requests."
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">Code</th>
                    <th className="px-5 py-3.5">Title &amp; Priority</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Location</th>
                    <th className="px-5 py-3.5">Assigned Provider</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-4 font-semibold text-xs text-slate-600 tabular-nums">
                        {c.complaint_code}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-[#14243A]">{c.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <PriorityBadge priority={c.priority} />
                          {c.escalated_at && c.status === 'pending' && (
                            <span className="text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 rounded-[8px] px-1.5 py-0.5">
                              SLA Escalated
                            </span>
                          )}
                          {c.is_preventive && (
                            <span className="text-[10px] font-semibold bg-teal-50 text-[#087F82] border border-teal-200 rounded-[8px] px-1.5 py-0.5">
                              Preventive
                            </span>
                          )}
                          {(c.me_too_count ?? 0) > 0 && (
                            <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded-[8px] px-1.5 py-0.5 tabular-nums">
                              +{c.me_too_count} Me Too
                            </span>
                          )}
                          {c.resident_confirmed_at && (
                            <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-[8px] px-1.5 py-0.5">
                              Confirmed
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-700">{c.category_name}</td>
                      <td className="px-5 py-4 text-slate-600">{c.location_label}</td>
                      <td className="px-5 py-4 text-slate-700">
                        {c.assigned_provider_name ?? (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <StatusChip status={c.status} compact />
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500 tabular-nums">
                        {new Date(c.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card Fallback */}
          <div className="md:hidden space-y-3">
            {items.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className="w-full text-left bg-white border border-slate-200 rounded-[12px] p-4 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {c.complaint_code}
                  </span>
                  <StatusChip status={c.status} compact />
                </div>
                <div className="font-semibold text-[#14243A]">{c.title}</div>
                <div className="text-xs text-slate-600">
                  {c.category_name} &middot; {c.location_label}
                </div>
              </button>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              Page {page} &middot; {complaintsQuery.data?.total ?? 0} total complaints
            </span>
            <div className="flex gap-2">
              <ActionButton
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </ActionButton>
              <ActionButton
                variant="secondary"
                disabled={!complaintsQuery.data?.has_more}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </ActionButton>
            </div>
          </div>
        </>
      )}

      {/* Slide-over Detail Drawer */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close complaint detail drawer"
            onClick={() => setSelectedId(null)}
            className="flex-1 bg-slate-900/45"
          />
          <aside className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-xl border-l border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Complaint Details
                </p>
                <h2 className="text-lg font-bold text-[#14243A] tabular-nums">
                  {detailQuery.data?.complaint_code ?? 'Loading...'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close drawer"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailQuery.isLoading ? (
              <SkeletonCard count={2} />
            ) : detailQuery.isError ? (
              <ErrorState
                message={detailQuery.error.message}
                onRetry={() => detailQuery.refetch()}
              />
            ) : detailQuery.data ? (
              <div className="space-y-5">
                <div className="flex items-center gap-2">
                  <StatusChip status={detailQuery.data.status} />
                  <PriorityBadge priority={detailQuery.data.priority} />
                  <span className="text-xs font-semibold text-[#087F82] bg-[#E6F4F4] px-2.5 py-1 rounded-[10px]">
                    {detailQuery.data.category_name}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-[#14243A]">{detailQuery.data.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                    {detailQuery.data.description}
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-[12px] p-4 space-y-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#087F82]" aria-hidden />
                    <span>
                      <strong>Location:</strong> {detailQuery.data.location_label}
                    </span>
                  </div>
                  {detailQuery.data.resident && (
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-slate-500" aria-hidden />
                      <span>
                        <strong>Resident:</strong> {detailQuery.data.resident.full_name}
                        {detailQuery.data.resident.unit_number
                          ? ` (${detailQuery.data.resident.unit_number})`
                          : ''}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-slate-500" aria-hidden />
                    <span>
                      <strong>Assigned Provider:</strong>{' '}
                      {detailQuery.data.assigned_provider?.full_name ?? 'Unassigned'}
                    </span>
                  </div>
                </div>

                {detailQuery.data.completion_notes && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-[12px] p-4 space-y-1">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      Provider Completion Notes
                    </div>
                    <p className="text-sm text-emerald-950">{detailQuery.data.completion_notes}</p>
                  </div>
                )}

                {detailQuery.data.status === 'completed' && (
                  <div className="bg-slate-50 border border-slate-200 rounded-[12px] p-4 space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Resident Rating &amp; Feedback
                    </div>
                    {detailQuery.data.feedback ? (
                      <>
                        <div className="flex items-center gap-2">
                          <RatingStars value={detailQuery.data.feedback.rating} size="md" />
                          <span className="text-sm font-bold text-[#14243A] tabular-nums">
                            {detailQuery.data.feedback.rating} / 5
                          </span>
                        </div>
                        {detailQuery.data.feedback.comment && (
                          <p className="text-sm text-slate-700">
                            {detailQuery.data.feedback.comment}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">No resident feedback submitted yet.</p>
                    )}
                  </div>
                )}

                {detailQuery.data.attachments.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Attachments
                    </h4>
                    <div className="grid grid-cols-2 gap-2.5">
                      {detailQuery.data.attachments.map((att) =>
                        att.signed_url ? (
                          <a
                            key={att.id}
                            href={att.signed_url}
                            target="_blank"
                            rel="noreferrer"
                            className="block rounded-[10px] overflow-hidden border border-slate-200"
                          >
                            <img
                              src={att.signed_url}
                              alt={att.attachment_type}
                              className="w-full h-28 object-cover"
                            />
                          </a>
                        ) : null,
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Audit Timeline
                  </h4>
                  <StatusTimeline
                    currentStatus={detailQuery.data.status}
                    history={detailQuery.data.history}
                  />
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      )}
    </AdminLayout>
  );
};
