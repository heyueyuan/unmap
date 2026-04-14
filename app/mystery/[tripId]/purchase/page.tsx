"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import type { GenericId } from "convex/values";
import { api } from "@/convex/_generated/api";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { UserAccountMenu } from "@/components/layout/UserAccountMenu";
import { VibeShell } from "@/components/layout/VibeShell";
import type { VibeId } from "@/convex/vibes/catalog";
import { useI18n } from "@/lib/i18n/I18nProvider";

function useDevCheckout(): boolean {
  return (
    process.env.NODE_ENV === "development" ||
    (typeof process.env.NEXT_PUBLIC_UNMAP_DEV_FEATURES === "string" &&
      process.env.NEXT_PUBLIC_UNMAP_DEV_FEATURES === "true")
  );
}

function formatMoney(n: number) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export default function MysteryPurchasePage() {
  const { t } = useI18n();
  const params = useParams();
  const tripId = params.tripId as string;
  const trip = useQuery(
    api.trips.getTrip,
    tripId ? { tripId: tripId as GenericId<"trips"> } : "skip",
  );
  const [purchaseComplete, setPurchaseComplete] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [duffelNote, setDuffelNote] = useState<string | null>(null);
  const [bookingFlight, setBookingFlight] = useState(false);
  const markPaid = useMutation(api.trips.markCheckoutPaid);
  const bookDuffelFlight = useAction(api.tripDuffelBooking.bookDuffelFlightOrder);
  const isDevCheckout = useDevCheckout();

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
      label: t(`vibes.${trip.vibe as VibeId}.title`),
    };
  }, [trip, t]);

  if (trip === undefined) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-2xl px-6 pt-28 pb-20">
          <p className="text-on-surface-variant">{t("purchase.loading")}</p>
        </main>
      </VibeShell>
    );
  }

  if (trip === null) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-2xl px-6 pt-28 pb-20">
          <p className="text-on-surface-variant">{t("purchase.notFound")}</p>
          <Link href="/plan" className="mt-4 inline-block font-semibold text-secondary underline">
            {t("purchase.backToPlan")}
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
            aria-label={t("purchase.backAria")}
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <Link href="/" className="font-headline text-xl font-black tracking-tighter text-slate-900 md:text-2xl">
            Unmap
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <UserAccountMenu />
        </div>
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
              {t("purchase.successKicker")}
            </p>
            <h1 className="mt-2 font-headline text-3xl font-black text-on-surface md:text-4xl">
              {t("purchase.successTitle")}
            </h1>
            <p className="mx-auto mt-4 max-w-md text-on-surface-variant">
              {duffelNote ??
                (isDevCheckout ? t("purchase.devSuccessNote") : t("purchase.successDefault"))}
            </p>
            <div className="mx-auto mt-10 max-w-sm rounded-2xl border border-outline-variant/30 bg-white/80 px-6 py-5 text-left shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                {t("purchase.previewTotal")}
              </p>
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
                {t("purchase.backMystery")}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <p className="font-headline text-xs font-bold uppercase tracking-widest text-secondary">
              {t("purchase.checkoutKicker")}
            </p>
            <h1 className="mt-2 font-headline text-3xl font-black text-on-surface md:text-4xl">{t("purchase.title")}</h1>
            <p className="mt-3 text-on-surface-variant">{t("purchase.intro")}</p>

            <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              {t("purchase.sandboxPara")}
            </div>

            <section className="mt-10 rounded-2xl border border-outline-variant/40 bg-white p-8 shadow-sm">
              <h2 className="font-headline text-lg font-bold text-on-surface">{t("purchase.orderSummary")}</h2>
              <p className="mt-1 text-sm text-on-surface-variant">{t("purchase.orderSummaryHint")}</p>
              <ul className="mt-6 space-y-4 border-b border-surface-container-highest pb-6">
                <li className="flex justify-between gap-4 text-sm">
                  <span>
                    <span className="font-medium text-on-surface">{t("purchase.mysteryBundle")}</span>
                    <span className="mt-0.5 block text-on-surface-variant">
                      {pricing.label} · {t("purchase.flightsStay")}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatMoney(pricing.subtotal)}</span>
                </li>
                <li className="flex justify-between gap-4 text-sm">
                  <span className="text-on-surface-variant">{t("purchase.taxesFees")}</span>
                  <span className="shrink-0 font-medium tabular-nums text-on-surface-variant">{formatMoney(pricing.fees)}</span>
                </li>
              </ul>
              <div className="mt-6 flex items-center justify-between">
                <span className="font-headline text-lg font-bold">{t("purchase.totalPreview")}</span>
                <span className="font-headline text-2xl font-black text-secondary">{formatMoney(pricing.total)}</span>
              </div>
              <p className="mt-2 text-xs text-on-surface-variant">
                {t("purchase.budgetLine")} {formatMoney(trip.budgetUsd)} · {t("purchase.tripWindow")}{" "}
                {trip.departureDate} → {trip.returnDate}
              </p>
            </section>

            <section className="mt-8 rounded-2xl border border-outline-variant/40 bg-surface-container-low p-8">
              <h2 className="font-headline text-lg font-bold text-on-surface">{t("plan.paymentMethod")}</h2>
              <p className="mt-1 text-sm text-on-surface-variant">{t("plan.paymentDisabled")}</p>
              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{t("purchase.nameOnCard")}</span>
                  <input
                    disabled
                    placeholder="Jordan Lee"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface opacity-70"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{t("purchase.cardNumber")}</span>
                  <input
                    disabled
                    placeholder="4242 4242 4242 4242"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface opacity-70"
                  />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label className="block">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{t("purchase.expiry")}</span>
                    <input
                      disabled
                      placeholder="MM / YY"
                      className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 opacity-70"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{t("purchase.cvc")}</span>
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
                {t("purchase.backMystery")}
              </Link>
              <div className="flex flex-col items-end gap-2">
                {checkoutError ? (
                  <p className="max-w-xs text-right text-sm text-red-700">{checkoutError}</p>
                ) : null}
                <button
                  type="button"
                  disabled={bookingFlight}
                  onClick={async () => {
                    setCheckoutError(null);
                    setDuffelNote(null);
                    setBookingFlight(true);
                    try {
                      await markPaid({ tripId: tripId as GenericId<"trips"> });
                      if (!isDevCheckout) {
                        try {
                          const r = await bookDuffelFlight({ tripId: tripId as GenericId<"trips"> });
                          if ("skipped" in r && r.skipped === "already_booked") {
                            setDuffelNote(
                              t("purchase.duffelSkipped", {
                                id: "orderId" in r && r.orderId ? ` (${r.orderId})` : "",
                              }),
                            );
                          } else if ("orderId" in r && r.orderId) {
                            setDuffelNote(
                              t("purchase.duffelOk", {
                                orderId: r.orderId,
                                ref:
                                  "bookingReference" in r && r.bookingReference
                                    ? ` · ref ${r.bookingReference}`
                                    : "",
                              }),
                            );
                          } else {
                            setDuffelNote(t("purchase.duffelDone"));
                          }
                        } catch (be) {
                          setDuffelNote(
                            t("purchase.duffelFail", {
                              msg: be instanceof Error ? be.message : String(be),
                            }),
                          );
                        }
                      }
                      setPurchaseComplete(true);
                    } catch (e) {
                      setCheckoutError(e instanceof Error ? e.message : t("purchase.checkoutErr"));
                    } finally {
                      setBookingFlight(false);
                    }
                  }}
                  className="rounded-full bg-primary px-10 py-4 font-headline font-bold text-on-primary shadow-xl transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {bookingFlight
                    ? isDevCheckout
                      ? t("purchase.saving")
                      : t("purchase.booking")
                    : isDevCheckout
                      ? t("purchase.completeDev")
                      : t("purchase.complete")}
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </VibeShell>
  );
}
