import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Camera, X } from 'lucide-react';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import type { ComplaintPriority } from '@shared/types/api';
import { MobileLayout } from '../../components/MobileLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const ResidentReportPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => mobileApi.getCategories(),
  });

  const defaultLoc = user?.unit ? `${user.unit.block_name}, Unit ${user.unit.unit_number}` : '';
  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [locationLabel, setLocationLabel] = useState(defaultLoc);
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!categoryId && categoriesQuery.data?.length) {
      setCategoryId(categoriesQuery.data[0].id);
    }
  }, [categoryId, categoriesQuery.data]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setFormError('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFormError('Photo size must be 5 MB or smaller.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhotoFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhotoFile(null);
    setPreviewUrl(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!categoryId) {
      setFormError('Please choose a maintenance category.');
      return;
    }
    if (title.trim().length < 4) {
      setFormError('Title must be at least 4 characters.');
      return;
    }
    if (locationLabel.trim().length < 2) {
      setFormError('Please provide the location inside your apartment or block.');
      return;
    }
    if (description.trim().length < 8) {
      setFormError('Description must be at least 8 characters so technicians can prepare.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await mobileApi.createComplaint({
        category_id: categoryId,
        title: title.trim(),
        description: description.trim(),
        location_label: locationLabel.trim(),
        priority,
      });

      if (photoFile) {
        await mobileApi.uploadAttachment(created.id, photoFile, 'issue_photo');
      }

      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      navigate(`/resident/complaints/${created.id}`, { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileLayout title={t('reportComplaintTitle')} unreadCount={unreadCount}>
      {categoriesQuery.isLoading ? (
        <SkeletonCard count={2} />
      ) : categoriesQuery.isError ? (
        <ErrorState
          message={categoriesQuery.error.message}
          onRetry={() => categoriesQuery.refetch()}
        />
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-4"
        >
          {formError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-[10px] p-3 flex items-start gap-2 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label htmlFor="category" className="block text-sm font-semibold text-[#14243A] mb-1.5">
              {t('serviceCategory')}
            </label>
            <select
              id="category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm focus:border-[#087F82] focus:outline-none"
            >
              {categoriesQuery.data?.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="title" className="block text-sm font-semibold text-[#14243A] mb-1.5">
              {t('issueTitle')}
            </label>
            <input
              id="title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Kitchen sink pipe leaking"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="location" className="block text-sm font-semibold text-[#14243A] mb-1.5">
                {t('locationLabel')}
              </label>
              <input
                id="location"
                type="text"
                required
                maxLength={160}
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="Block & Unit / Area"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="priority" className="block text-sm font-semibold text-[#14243A] mb-1.5">
                {t('priorityLabel')}
              </label>
              <select
                id="priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm focus:border-[#087F82] focus:outline-none"
              >
                <option value="low">{t('priorityLow')}</option>
                <option value="medium">{t('priorityMedium')}</option>
                <option value="high">{t('priorityHigh')}</option>
                <option value="urgent">{t('priorityUrgent')}</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-semibold text-[#14243A] mb-1.5">
              {t('descriptionLabel')}
            </label>
            <textarea
              id="description"
              required
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue clearly so an eligible provider can respond quickly."
              className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#14243A] mb-1.5">
              Photo Attachment (Optional)
            </span>
            {previewUrl ? (
              <div className="relative rounded-[12px] overflow-hidden border border-slate-200 bg-slate-50">
                <img src={previewUrl} alt="Selected issue preview" className="w-full h-44 object-cover" />
                <button
                  type="button"
                  onClick={clearFile}
                  aria-label="Remove attached photo"
                  className="absolute top-2 right-2 w-9 h-9 rounded-full bg-[#14243A]/85 text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 min-h-[52px] px-4 py-3 rounded-[10px] border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-medium text-slate-700 cursor-pointer">
                <Camera className="w-4 h-4 text-[#087F82]" aria-hidden />
                <span>Attach photo (JPG, PNG, WebP up to 5 MB)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <ActionButton type="submit" loading={submitting} fullWidth>
            {submitting ? t('submittingBtn') : t('submitComplaintBtn')}
          </ActionButton>
        </form>
      )}
    </MobileLayout>
  );
};
