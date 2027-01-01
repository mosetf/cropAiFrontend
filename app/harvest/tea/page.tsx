'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import AppNavbar from '@/components/AppNavbar';
import { Button, PageHeader } from '@/components';
import apiClient from '@/lib/api';
import { ProtectedRoute } from '@/utils/ProtectedRoute';
import { useInactivityTimer } from '@/hooks/useInactivityTimer';
import { isAxiosError } from 'axios';
import { deliveryScope } from '@/lib/tea-delivery-scope';
import { ChevronLeft, ClipboardList, Leaf } from 'lucide-react';

const ROOT = '/api/v1/tea-planner/';
type Entry = { id: number; date: string; kg: string; receipt: string | null };
type Summary = {
  entries: Entry[];
  total_kg: string | null;
  complete: boolean;
  can_complete: boolean;
  historical_totals: { month: string; total_kg: string }[];
  historical_median_kg: string | null;
};
function farmDay() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  return [get('year'), get('month'), get('day')].join('-');
}
function message(error: unknown) {
  if (!isAxiosError(error)) return 'That did not save. Please try again.';
  const details: unknown = error.response?.data;
  if (details && typeof details === 'object') {
    for (const value of Object.values(details)) {
      if (typeof value === 'string') return value;
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
    }
  }
  return 'Could not reach the planner. Try again when you’re connected.';
}
function TeaPlanner() {
  useInactivityTimer();
  const [plot, setPlot] = useState('');
  const [month, setMonth] = useState(farmDay().slice(0, 7));
  const [scope, setScope] = useState<{ plot: string; month: string } | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [date, setDate] = useState(farmDay);
  const [historyPlot, setHistoryPlot] = useState('');
  const [kg, setKg] = useState('');
  const [receipt, setReceipt] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const saving = useRef(false);
  const submission = useRef<{ payload: string; id: string } | null>(null);

  useEffect(() => {
    if (!scope) return;
    const controller = new AbortController();
    setLoading(true);
    setSummary(null);
    apiClient.get<Summary>(ROOT, { params: scope, signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setSummary(result.data); })
      .catch(error => { if (!controller.signal.aborted) setError(message(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [scope, refresh]);

  async function changeLog(action: () => Promise<unknown>, success: string) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true); setError(''); setStatus('');
    try {
      await action();
      setStatus(success);
      setRefresh(v => v + 1);
    } catch (error) { setError(message(error)); }
    finally { saving.current = false; setBusy(false); }
  }

  function openLog(event: FormEvent) {
    event.preventDefault();
    const selected = deliveryScope(historyPlot || plot, month + '-01');
    if (saving.current || !selected) return;
    setError(''); setStatus(''); setSummary(null);
    setScope(selected);
  }

  function saveDelivery(event: FormEvent) {
    event.preventDefault();
    if (saving.current) return;
    const selected = deliveryScope(plot, date);
    if (!selected) { setError('Enter a plot name and a valid delivery date.'); return; }
    const data = { plot: selected.plot, date, kg, receipt: receipt.trim() };
    const payload = JSON.stringify(data);
    if (submission.current?.payload !== payload) submission.current = { payload, id: crypto.randomUUID() };
    const requestId = submission.current.id;
    void changeLog(async () => {
      await apiClient.post(ROOT, { ...data, request_id: requestId });
      setKg(''); setReceipt('');
      setScope(selected); setHistoryPlot(selected.plot); setMonth(selected.month);
      submission.current = null;
    }, 'Delivery recorded.');
  }

  function toggleComplete() {
    if (!scope || !summary) return;
    const complete = !summary.complete;
    const confirm_zero = complete && summary.entries.length === 0;
    if (confirm_zero && !window.confirm('Confirm that this plot had no green-leaf deliveries for the entire month.')) return;
    void changeLog(() => apiClient.post(ROOT + 'complete/', { ...scope, complete, confirm_zero }),
      complete ? 'Month marked complete.' : 'Month reopened.');
  }

  const inputClass = "min-h-12 w-full min-w-0 rounded-xl border border-line bg-bg px-3 py-2 text-[16px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  const labelClass = "block space-y-1.5 text-[15px] font-medium text-ink";
  return <>
    <AppNavbar />
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <Link href="/dashboard" className="mb-4 inline-flex min-h-11 items-center gap-1 text-accent"><ChevronLeft size={19} aria-hidden="true" /> Home</Link>
      <PageHeader title="Tea harvest planner" description="Record fresh green leaf deliveries and track what each plot has delivered." />

      <form onSubmit={saveDelivery} className="mt-6 rounded-squircle border border-line bg-surface p-5 shadow-card sm:p-7" aria-labelledby="record-heading">
        <div className="mb-5 flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Leaf size={21} aria-hidden="true" /></span>
          <div>
            <h2 id="record-heading" className="text-xl font-semibold tracking-tight">Record a delivery</h2>
            <p className="mt-1 text-[15px] text-ink-2">Use the weight from your weigh-in or delivery receipt.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass + ' sm:col-span-2'}>Plot name
            <input className={inputClass} value={plot} onChange={e => setPlot(e.target.value)} maxLength={80} required placeholder="e.g. North plot" disabled={busy} autoComplete="off" />
            <span className="block text-[13px] font-normal text-ink-3">Reuse the same name to keep deliveries together.</span>
          </label>
          <label className={labelClass}>Delivery date
            <input className={inputClass} type="date" max={farmDay()} value={date} onChange={e => setDate(e.target.value)} required disabled={busy} />
          </label>
          <label className={labelClass}>Fresh green leaf (kg)
            <input className={inputClass} type="number" inputMode="decimal" min="0.01" max="99999999.99" step="0.01" placeholder="e.g. 24.5" value={kg} onChange={e => setKg(e.target.value)} required disabled={busy} />
          </label>
        </div>
        <details className="mt-3 text-[15px]">
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-accent">Add a receipt reference (optional)</summary>
          <label className={labelClass}>Receipt reference
            <input className={inputClass} value={receipt} maxLength={80} onChange={e => setReceipt(e.target.value)} disabled={busy} />
          </label>
        </details>
        {error && <p role="alert" className="my-3 rounded-xl bg-bad-soft p-3 text-[15px] text-bad">{error}</p>}
        <Button className="mt-3 w-full sm:w-auto" type="submit" disabled={busy} isLoading={busy}>Save delivery</Button>
        <p role="status" aria-live="polite" className="mt-3 text-[15px] font-medium text-ink-2">{status}</p>
      </form>

      <details className="mt-5 rounded-squircle border border-line bg-surface px-5">
        <summary className="min-h-12 cursor-pointer py-3 font-semibold text-ink">View delivery history</summary>
        <form onSubmit={openLog} className="grid items-end gap-3 pb-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" aria-label="Find past tea deliveries">
          <label className={labelClass}>Plot name
            <input className={inputClass} value={historyPlot} onChange={e => setHistoryPlot(e.target.value)} placeholder={plot || "e.g. North plot"} maxLength={80} disabled={busy} />
          </label>
          <label className={labelClass}>Month
            <input className={inputClass} type="month" value={month} onChange={e => setMonth(e.target.value)} max={farmDay().slice(0, 7)} required disabled={busy} />
          </label>
          <Button type="submit" variant="secondary" disabled={busy || !(historyPlot || plot).trim()}>Show deliveries</Button>
        </form>
      </details>

      {loading && <p role="status" className="mt-4 text-ink-2">Loading delivery totals…</p>}
      {scope && summary && <section aria-labelledby="summary-heading" className="mt-6 rounded-squircle border border-line bg-surface p-5 sm:p-7">
        <div className="mb-4 flex items-center gap-2 text-accent">
          <ClipboardList size={19} aria-hidden="true" />
          <h2 id="summary-heading" className="text-lg font-semibold text-ink">{scope.plot} / {scope.month}</h2>
        </div>
        {summary.total_kg === null ? (
          <p className="text-ink-2">No deliveries recorded for this month. The total is unknown.</p>
        ) : (
          <p className="text-ink-2"><strong className="num mr-1 text-2xl text-ink">{summary.total_kg} kg</strong> green leaf delivered</p>
        )}
        <p className="mt-1 text-[14px] text-ink-2">{summary.complete ? 'Month complete' : 'Month incomplete. Only recorded deliveries are included.'}</p>
        {summary.can_complete && (
          <Button className="mt-3" variant="secondary" type="button" onClick={toggleComplete} disabled={busy}>
            {summary.complete ? 'Reopen month' : summary.entries.length ? 'Mark month complete' : 'Confirm no deliveries'}
          </Button>
        )}
        {summary.entries.length > 0 && <ul className="mt-4 divide-y divide-line border-t border-line">
          {summary.entries.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 py-1">
            <span className="break-all"><strong>{item.kg} kg</strong> on {item.date}{item.receipt && ` · ${item.receipt}`}</span>
            <button type="button" className="min-h-11 px-1 text-bad underline underline-offset-2" disabled={busy}
              aria-label={`Remove ${item.kg} kg delivery on ${item.date}`}
              onClick={() => {
                if (window.confirm('Remove this delivery? You can enter it again if needed.')) {
                  void changeLog(() => apiClient.delete(ROOT + item.id + '/'), 'Delivery removed.');
                }
              }}>Remove</button>
          </li>)}
        </ul>}
        {summary.historical_totals.length > 0 && (
          <details className="mt-4 border-t border-line">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">Same month in past years</summary>
            <p className="text-ink-2">Complete months on this plot only.</p>
            <ul className="mt-2">{summary.historical_totals.map(item => <li key={item.month}>{item.month}: {item.total_kg} kg</li>)}</ul>
            {summary.historical_median_kg !== null && <p className="mt-2">Planning baseline: {summary.historical_median_kg} kg. This is the median of those records, not a forecast.</p>}
          </details>
        )}
      </section>}
    </main>
  </>;
}

export default function TeaPlannerPage() {
  return <ProtectedRoute><TeaPlanner /></ProtectedRoute>;
}
