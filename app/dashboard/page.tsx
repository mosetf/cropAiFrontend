'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ChevronRight, MonitorSmartphone, Plus, Leaf } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { ProtectedRoute } from '@/utils/ProtectedRoute';
import { useInactivityTimer } from '@/hooks/useInactivityTimer';
import apiClient from '@/lib/api';
import { formatDate, formatKes } from '@/lib/units';
import { YieldPrediction, RiskLevel } from '@/types';
import AppNavbar from '@/components/AppNavbar';
import { Group, Row } from '@/components/Group';

const RISK_DOT: Record<RiskLevel, string> = {
  low: 'bg-good',
  medium: 'bg-warn',
  high: 'bg-bad',
};

function titleCase(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function DashboardContent() {
  const { user } = useAuthStore();
  const [predictions, setPredictions] = useState<YieldPrediction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  useInactivityTimer();

  const load = useCallback(() => {
    setIsLoading(true);
    setLoadFailed(false);
    apiClient.get('/api/v1/predictions/')
      .then(r => setPredictions(Array.isArray(r.data) ? r.data : []))
      .catch(() => setLoadFailed(true))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const total = predictions.length;
  const avgYield = total ? (predictions.reduce((a, p) => a + p.predicted_yield, 0) / total).toFixed(1) : '–';
  const name = user?.email ? user.email.split('@')[0] : '';

  return (
    <>
      <AppNavbar />
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6">
        <header className="mb-6">
          <h1 className="break-words text-[34px] font-bold leading-[1.05] tracking-[-0.035em] sm:text-[44px]">
            Welcome back{name ? `, ${name}` : ''}
          </h1>
          <p className="mt-2 text-[17px] text-ink-2">Plan a seasonal crop or record what you’ve delivered.</p>
        </header>

        <nav aria-label="Farm tools" className="mb-8 grid gap-3 sm:grid-cols-2">
          <Link href="/predict" className="flex min-h-24 items-center gap-3 rounded-squircle bg-accent p-4 text-on-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
            <Plus size={23} aria-hidden="true" className="shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block font-semibold">New estimate</span>
              <span className="block text-[14px]">Plan a seasonal crop</span>
            </div>
            <ChevronRight size={19} aria-hidden="true" className="shrink-0" />
          </Link>
          <Link href="/harvest/tea" className="flex min-h-24 items-center gap-3 rounded-squircle border border-line bg-surface p-4 text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Leaf size={19} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <span className="block font-semibold">Record tea delivery</span>
              <span className="block text-[14px] text-ink-2">Log green leaf by plot</span>
            </div>
            <ChevronRight size={19} aria-hidden="true" className="shrink-0 text-accent" />
          </Link>
        </nav>

        {loadFailed && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-[14px] bg-bad-soft p-4 text-[15px] text-bad">
            <AlertCircle className="mt-0.5 shrink-0" size={19} aria-hidden="true" />
            <p className="flex-1">We couldn&apos;t load your estimates.</p>
            <button onClick={load} className="font-semibold underline underline-offset-4">Try again</button>
          </div>
        )}

        <div className="space-y-8">
          <Group title="Overview">
            <Row label="Estimates created" value={<span className="num font-semibold text-ink">{isLoading ? '…' : total}</span>} />
            <Row label="Average yield" value={<span className="num font-semibold text-ink">{isLoading ? '…' : total ? `${avgYield} t/ha` : '–'}</span>} />
          </Group>

          <section>
            <h2 className="group-title">Recent estimates</h2>
            {isLoading ? (
              <div className="group" aria-busy="true" aria-label="Loading estimates">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="row">
                    <div className="flex-1 space-y-2">
                      <div className="skeleton h-4 w-24" />
                      <div className="skeleton h-3 w-40" />
                    </div>
                    <div className="skeleton h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : total > 0 ? (
              <ul className="group">
                {predictions.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <Link href={`/results/${p.id}`} className="row row-link">
                      <span
                        aria-label={`${p.risk_level} risk`}
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${RISK_DOT[p.risk_level] ?? 'bg-ink-3'}`}
                      />
                      <div className="row-label min-w-0">
                        <p className="font-semibold">{titleCase(p.crop)}</p>
                        <p className="text-[14px] text-ink-3">{p.location} · {formatDate(p.created_at)}</p>
                      </div>
                      <div className="text-right">
                        <p className="num font-semibold">{p.predicted_yield.toFixed(1)} t/ha</p>
                        <p className="num text-[14px] text-ink-3">{formatKes(p.net_profit)}</p>
                      </div>
                      <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              !loadFailed && (
                <div className="group px-6 py-10 text-center">
                  <p className="mx-auto max-w-sm text-[17px] text-ink-2">
                    No estimates yet. Start with a seasonal crop.
                  </p>
                  <Link href="/predict" className="btn btn-primary mt-6">Create an estimate</Link>
                </div>
              )
            )}
          </section>

          <Group title="Account">
            <Link href="/sessions" className="row row-link">
              <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                <MonitorSmartphone size={17} />
              </span>
              <div className="row-label min-w-0">
                <p>Active sessions</p>
                <p className="text-[14px] text-ink-3">View and revoke logins</p>
              </div>
              <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden="true" />
            </Link>
          </Group>
        </div>
      </main>
    </>
  );
}

export default function Dashboard() {
  return <ProtectedRoute><DashboardContent /></ProtectedRoute>;
}
