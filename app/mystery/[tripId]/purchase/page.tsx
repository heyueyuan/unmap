"use client";

import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import type { GenericId } from "convex/values";
import { api } from "@/convex/_generated/api";
import { VibeShell } from "@/components/layout/VibeShell";
import type { VibeId } from "@/convex/vibes/catalog";
import { VIBE_UI } from "@/convex/vibes/catalog";

function formatMoney(n: number) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export default function MysteryPurchasePage() {
  const params = useParams();
  const tripId = params.tripId as string;
  const trip = useQuery(
    api.trips.getTrip,
    tripId ? { tripId: tripId as GenericId<"trips"> } : "skip",
  );
  const [purchaseComplete, setPurchaseComplete] = useState(false);

  const pricing = useMemo(() => {
    if (!trip || trip === null) return { subtotal: 0, fees: 0, total: 0, label: "—" };
    const budget = trip.budgetUsd;
    const est = "fuzzyPlan" in trip && trip.fuzzyPlan?.estimatedTotalUsd != null
      ? trip.fuzzyPlan.estimatedTotalUsd
      : Math.round(budget * 0.72);
    const fees = Math.round(est * 0.08);
    return {
      subtotal: est,
      fees,
      total: est + fees,
      label: VIBE_UI[trip.vibe as VibeId].title,
    };
  }, [trip]);

  if (trip === undefined) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-2xl px-6 pt-28 pb-20">
          <p className="text-on-surface-variant">Loading…</p>
        </main>
      </VibeShell>
    );
  }

  if (trip === null) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-2xl px-6 pt-28 pb-20">
          <p className="text-on-surface-variant">Trip not found.</p>
          <Link href="/plan" className="mt-4 inline-block font-semibold text-secondary underline">
            Back to plan
          </Link>
        </main>
      </VibeShell>
    );
  }

  return (
    <VibeShell bare>
      <header className="fixed top-0 z-50 flex h-20 w-full items-center justify-between border-b border-outline-variant/20 bg-white/90 px-6 backdrop-blur-xl md:px-10">
        <div className="flex items-center gap-6">
          <Link
            href={`/mystery/${tripId}`}
            className="text-slate-500 transition-transform hover:scale-105"
            aria-label="Back to mystery"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <Link href="/" className="font-headline text-xl font-black tracking-tighter text-slate-900 md:text-2xl">
            VibeBox
          </Link>
        </div>
        <UserButton />
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-24 pt-28">
        {purchaseComplete ? (
          <div className="rounded-3xl border border-emerald-200/80 bg-linear-to-b from-emerald-50/90 to-white px-8 py-12 text-center shadow-lg md:px-12">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
              <span className="material-symbols-outlined text-5xl" aria-hidden>
                check
              </span>
            </div>
            <p className="mt-8 font-headline text-xs font-bold uppercase tracking-widest text-emerald-800/90">
              Preview checkout
            </p>
            <h1 className="mt-2 font-headline text-3xl font-black text-on-surface md:text-4xl">Purchase successful</h1>
            <p className="mx-auto mt-4 max-w-md text-on-surface-variant">
              This is a demo confirmation only — no card was charged and no tickets were issued. When payments go live,
              you&apos;ll see a real receipt here.
            </p>
            <div className="mx-auto mt-10 max-w-sm rounded-2xl border border-outline-variant/30 bg-white/80 px-6 py-5 text-left shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Preview total</p>
              <p className="mt-1 font-headline text-2xl font-black text-secondary tabular-nums">{formatMoney(pricing.total)}</p>
              <p className="mt-2 text-sm text-on-surface-variant">
                {pricing.label} · {trip.departureDate} → {trip.returnDate}
              </p>
            </div>
            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link
                href={`/mystery/${tripId}`}
                className="inline-flex w-full max-w-xs items-center justify-center rounded-full bg-primary px-10 py-4 font-headline font-bold text-on-primary shadow-xl transition hover:bg-primary/90 sm:w-auto"
              >
                Back to mystery
              </Link>
            </div>
          </div>
        ) : (
          <>
            <p className="font-headline text-xs font-bold uppercase tracking-widest text-secondary">Checkout preview</p>
            <h1 className="mt-2 font-headline text-3xl font-black text-on-surface md:text-4xl">Secure your mystery</h1>
            <p className="mt-3 text-on-surface-variant">
              Hold your place with a preview total. Real card charges and ticketing integrations are not wired up yet.
            </p>

            <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <span className="font-semibold">Preview only.</span> Completing this flow does not process a payment or issue
              tickets.
            </div>

            <section className="mt-10 rounded-2xl border border-outline-variant/40 bg-white p-8 shadow-sm">
              <h2 className="font-headline text-lg font-bold text-on-surface">Order summary</h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                Destination name stays hidden until reveal — line items use your vibe and fuzzy estimates.
              </p>
              <ul className="mt-6 space-y-4 border-b border-surface-container-highest pb-6">
                <li className="flex justify-between gap-4 text-sm">
                  <span>
                    <span className="font-medium text-on-surface">Mystery bundle</span>
                    <span className="mt-0.5 block text-on-surface-variant">{pricing.label} · flights &amp; stay estimate</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatMoney(pricing.subtotal)}</span>
                </li>
                <li className="flex justify-between gap-4 text-sm">
                  <span className="text-on-surface-variant">Taxes &amp; carrier fees (est.)</span>
                  <span className="shrink-0 font-medium tabular-nums text-on-surface-variant">{formatMoney(pricing.fees)}</span>
                </li>
              </ul>
              <div className="mt-6 flex items-center justify-between">
                <span className="font-headline text-lg font-bold">Total due (preview)</span>
                <span className="font-headline text-2xl font-black text-secondary">{formatMoney(pricing.total)}</span>
              </div>
              <p className="mt-2 text-xs text-on-surface-variant">
                Budget ceiling you set: {formatMoney(trip.budgetUsd)} · Trip window{" "}
                {trip.departureDate} → {trip.returnDate}
              </p>
            </section>

            <section className="mt-8 rounded-2xl border border-outline-variant/40 bg-surface-container-low p-8">
              <h2 className="font-headline text-lg font-bold text-on-surface">Payment method</h2>
              <p className="mt-1 text-sm text-on-surface-variant">Fields are disabled until we connect Stripe or another processor.</p>
              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Name on card</span>
                  <input
                    disabled
                    placeholder="Jordan Lee"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface opacity-70"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Card number</span>
                  <input
                    disabled
                    placeholder="4242 4242 4242 4242"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface opacity-70"
                  />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label className="block">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Expiry</span>
                    <input
                      disabled
                      placeholder="MM / YY"
                      className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 opacity-70"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">CVC</span>
                    <input
                      disabled
                      placeholder="123"
                      className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 opacity-70"
                    />
                  </label>
                </div>
              </div>
            </section>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:justify-between">
              <Link
                href={`/mystery/${tripId}`}
                className="rounded-full border border-outline-variant px-8 py-4 text-center font-headline font-bold text-on-surface transition hover:bg-white"
              >
                Back to mystery
              </Link>
              <button
                type="button"
                onClick={() => setPurchaseComplete(true)}
                className="rounded-full bg-primary px-10 py-4 font-headline font-bold text-on-primary shadow-xl transition hover:bg-primary/90"
              >
                Complete purchase (preview)
              </button>
            </div>
          </>
        )}
      </main>
    </VibeShell>
  );
}
