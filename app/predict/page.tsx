'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ChevronLeft } from 'lucide-react';
import { ProtectedRoute } from '@/utils/ProtectedRoute';
import { useInactivityTimer } from '@/hooks/useInactivityTimer';
import apiClient from '@/lib/api';
import { createEstimateSubmission, type EstimateSubmissionState } from '@/lib/estimate-submit';
import { parseCrops, groupLocations } from '@/lib/meta';
import AppNavbar from '@/components/AppNavbar';
import { Button, PageHeader } from '@/components';
import { CropOption, LocationsGrouped } from '@/types';

/** YYYY-MM-DD for today plus an offset, in the visitor's own time zone. */
function isoDay(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const SEASONAL_FALLBACK = ['maize', 'beans', 'potatoes', 'wheat', 'sorghum'] as const;
const FALLBACK_CROPS: CropOption[] = [...SEASONAL_FALLBACK, 'rice', 'cassava', 'coffee', 'tea'].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
})) as CropOption[];

function FieldRow({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="row">
      <label htmlFor={id} className="row-label min-w-0 cursor-pointer">
        {label}
        {hint && <span className="block text-[13px] leading-snug text-ink-3">{hint}</span>}
      </label>
      {children}
    </div>
  );
}

function PredictContent() {
  const router = useRouter();
  useInactivityTimer();

  const [crops, setCrops] = useState<CropOption[]>([]);
  const [locationsGrouped, setLocationsGrouped] = useState<LocationsGrouped>({});
  const [metaLoading, setMetaLoading] = useState(true);
  const [submission, setSubmission] = useState<EstimateSubmissionState>({ phase: 'idle' });
  const isLoading = submission.phase === 'submitting';
  const failure = submission.phase === 'retry' || submission.phase === 'error' ? submission : null;

  // Weather is fetched by the server for the chosen location, so it is not asked for here.
  const [formData, setFormData] = useState({
    crop: 'maize', location: 'Nakuru', planting_date: '',
    soil_ph: 6.0, soil_moisture: 25.0, organic_carbon: 1.5, fertilizer_kg_ha: 100.0,
  });

  useEffect(() => {
    Promise.all([apiClient.get('/api/v1/meta/crops/'), apiClient.get('/api/v1/meta/locations/')])
      .then(([cr, lo]) => { setCrops(parseCrops(cr.data)); setLocationsGrouped(groupLocations(lo.data)); })
      .catch(() => {})
      .finally(() => setMetaLoading(false));
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: ['crop', 'location', 'planting_date'].includes(name) ? value : parseFloat(value) || 0 }));
  };

  const cropOptions = crops.length > 0 ? crops : FALLBACK_CROPS;
  const selectedCrop = cropOptions.find(c => c.value === formData.crop);
  const canEstimate = selectedCrop?.availability === undefined
    ? SEASONAL_FALLBACK.some(c => c === formData.crop)
    : selectedCrop.availability === 'prototype_estimate';
  const estimateOptions = cropOptions.filter(c => c.availability ? c.availability === 'prototype_estimate' : SEASONAL_FALLBACK.some(v => v === c.value));
  const harvestOptions = cropOptions.filter(c => !estimateOptions.includes(c));
  const coverage = selectedCrop?.coverage?.find(e => e.county === formData.location);

  const [submitEstimate] = useState(() => createEstimateSubmission({
    send: async (input: typeof formData): Promise<number> => {
      const result = await apiClient.post('/api/v1/predictions/', { ...input, predicted_yield: 0, harvest_window: '', net_profit: 0 });
      return result.data.id;
    },
    onState: setSubmission,
    onSuccess: id => router.push(`/results/${id}`),
  }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEstimate) return;
    void submitEstimate(formData);
  };

  const numberRow = (name: 'soil_ph' | 'soil_moisture' | 'organic_carbon' | 'fertilizer_kg_ha', label: string, props: { step: number; min: number; max?: number; hint?: string }) => (
    <FieldRow id={name} label={label} hint={props.hint}>
      <input
        id={name}
        type="number"
        inputMode="decimal"
        name={name}
        step={props.step}
        min={props.min}
        max={props.max}
        value={formData[name]}
        onChange={handleChange}
        className="control"
      />
    </FieldRow>
  );

  return (
    <>
      <AppNavbar />
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-6">
        <Link href="/dashboard" className="-ml-2 mb-4 inline-flex min-h-[44px] items-center gap-0.5 rounded-full px-2 text-[17px] font-medium text-accent">
          <ChevronLeft size={22} aria-hidden="true" /> Home
        </Link>

        <PageHeader title="New estimate" description="Pick a seasonal crop for a prototype estimate, or find harvest tools in the list below." />

        <form onSubmit={handleSubmit} className="space-y-8">
          {canEstimate && failure && (
            <div role="alert" className="flex items-start gap-3 rounded-[14px] bg-bad-soft p-4 text-[15px] text-bad">
              <AlertCircle className="mt-0.5 shrink-0" size={19} aria-hidden="true" />
              <div>
                <p>{failure.message}</p>
                {failure.mayAlreadyBeSaved && (
                  <Link href="/dashboard" className="inline-flex min-h-11 items-center font-semibold underline">
                    Check recent estimates
                  </Link>
                )}
              </div>
            </div>
          )}

          <fieldset disabled={isLoading} className="min-w-0 space-y-8">
          <section>
            <h2 className="group-title">Crop and place</h2>
            <div className="group">
              <FieldRow id="crop" label="Crop">
                <select id="crop" name="crop" value={formData.crop} onChange={handleChange} disabled={metaLoading} className="control control-select">
                  <optgroup label="Seasonal estimates">
                    {estimateOptions.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </optgroup>
                  <optgroup label="Harvest tools and crop information">
                    {harvestOptions.map(c => <option key={c.value} value={c.value}>{c.label}{c.value === 'tea' ? ' (delivery log)' : ''}</option>)}
                  </optgroup>
                </select>
              </FieldRow>
              <FieldRow id="location" label="Location">
                <select id="location" name="location" value={formData.location} onChange={handleChange} disabled={metaLoading} className="control control-select">
                  {Object.keys(locationsGrouped).length > 0 ? Object.entries(locationsGrouped).map(([region, locs]) => (
                    <optgroup key={region} label={region}>{locs.map(loc => <option key={loc.value} value={loc.value}>{loc.label}</option>)}</optgroup>
                  )) : (
                    <>
                      <option value="Nakuru">Nakuru</option><option value="Eldoret">Eldoret</option>
                      <option value="Kisumu">Kisumu</option><option value="Meru">Meru</option>
                      <option value="Kitale">Kitale</option>
                    </>
                  )}
                </select>
              </FieldRow>
              {canEstimate && (
              <FieldRow id="planting_date" label="Planting date" hint="For a current estimate, the estimated harvest window must still be open.">
                <input
                  id="planting_date"
                  type="date"
                  name="planting_date"
                  value={formData.planting_date}
                  min={isoDay(-180)}
                  max={isoDay(180)}
                  onChange={handleChange}
                  required
                  className="control"
                />
              </FieldRow>
              )}
            </div>
          </section>

          {!canEstimate && (
            <section aria-live="polite" className="rounded-squircle bg-surface p-5 shadow-card">
              <h2 className="font-semibold">
                {formData.crop === 'tea' ? 'Track tea deliveries' : formData.crop === 'coffee' ? 'Coffee season planner is not available yet' : 'Yield estimate not available'}
              </h2>
              <p className="mt-2 text-ink-2">{selectedCrop?.message || 'CropAI cannot estimate yield for this crop.'}</p>
              {formData.crop === 'tea' && (
                <Link href="/harvest/tea" className="mt-3 inline-flex min-h-[44px] items-center font-semibold text-accent underline">
                  Open the tea harvest planner
                </Link>
              )}

              {selectedCrop?.lifecycle === 'recurring' && (
                <details className="mt-4 border-t border-line pt-2">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold">County evidence</summary>
                  {coverage ? (
                    <>
                      <p className="mt-1">{coverage.status === 'documented_production' ? 'Documented production' : 'Limited evidence'}</p>
                      <p className="text-ink-2">{coverage.note}</p>
                      <a href={coverage.source_url} className="text-accent underline">{coverage.source}</a>
                    </>
                  ) : <p className="text-ink-2">CropAI has not reviewed evidence for this county. That does not mean the crop is unsuitable.</p>}
                </details>
              )}
              <button type="button" className="mt-3 min-h-11 text-accent underline underline-offset-2"
                onClick={() => setFormData(previous => ({ ...previous, crop: estimateOptions[0]?.value ?? 'maize' }))}>
                Back to seasonal estimates
              </button>
            </section>
          )}

          {canEstimate && <>
          <section>
            <h2 className="group-title">Soil</h2>
            <div className="group">
              {numberRow('soil_ph', 'Soil pH', { step: 0.1, min: 3, max: 10, hint: 'Most crops like 5.5 to 7.0' })}
              {numberRow('soil_moisture', 'Soil moisture (%)', { step: 0.5, min: 0, max: 100, hint: 'Field capacity is 20 to 30%' })}
              {numberRow('organic_carbon', 'Organic carbon (%)', { step: 0.1, min: 0, max: 10 })}
              {numberRow('fertilizer_kg_ha', 'Fertilizer (kg/ha)', { step: 5, min: 0 })}
            </div>
            <p className="group-foot">
              These start at typical values. Your own soil readings give a better estimate.
            </p>
          </section>

          <div>
            <Button type="submit" aria-busy={isLoading} size="lg" isLoading={isLoading} className="w-full">
              {isLoading ? 'Working out your estimate…' : failure?.phase === 'retry' ? 'Try again' : 'Get my estimate'}
            </Button>
            <p role="status" aria-live="polite" className="mt-4 px-1 text-center text-[13px] leading-snug text-ink-3">
              {isLoading
                ? 'This can take up to a minute while we check the weather and write your advice.'
                : failure?.phase === 'retry'
                  ? 'Retry uses the values shown above.'
                  : "Weather for your location is fetched automatically. If it can't be reached, the result labels the fallback."}
            </p>
          </div>
          </>}
          </fieldset>
        </form>
      </main>
    </>
  );
}

export default function PredictPage() {
  return <ProtectedRoute><PredictContent /></ProtectedRoute>;
}
