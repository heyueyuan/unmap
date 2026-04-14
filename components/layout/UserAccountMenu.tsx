"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import type { VibeId } from "@/convex/vibes/catalog";
import { useI18n } from "@/lib/i18n/I18nProvider";

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/** departure ≤ today ≤ return → now; departure > today → future; return < today → past */
function timeBucket(t: Doc<"trips">): "now" | "future" | "past" {
  const today = todayIsoDate();
  if (t.returnDate < today) return "past";
  if (t.departureDate > today) return "future";
  return "now";
}

function tripLabel(doc: Doc<"trips">, t: (path: string) => string) {
  const vibe =
    t(`vibes.${doc.vibe as VibeId}.title`) ||
    t("account.tripFallback");
  const dest = doc.destinationDisplayName?.trim();
  const place = dest ? dest : `${doc.originIata} → ?`;
  return `${vibe} · ${place}`;
}

function PaidBadge({
  paid,
  labels,
}: {
  paid: boolean;
  labels: { paid: string; unpaid: string };
}) {
  return (
    <span
      className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
        paid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
      }`}
    >
      {paid ? labels.paid : labels.unpaid}
    </span>
  );
}

function TripLinkRow({
  tripDoc,
  t,
}: {
  tripDoc: Doc<"trips">;
  t: (path: string) => string;
}) {
  const paid = tripDoc.paymentStatus === "paid";
  const paidLabels = { paid: t("account.paid"), unpaid: t("account.unpaid") };
  return (
    <li>
      <Link
        href={`/mystery/${tripDoc._id}`}
        className="flex items-start gap-1 px-3 py-2 text-left text-sm text-on-surface transition hover:bg-secondary/10"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-start font-medium">
            <span className="min-w-0 truncate">{tripLabel(tripDoc, t)}</span>
            <PaidBadge paid={paid} labels={paidLabels} />
          </span>
          <span className="mt-0.5 block text-[11px] text-on-surface-variant tabular-nums">
            {tripDoc.departureDate} → {tripDoc.returnDate}
          </span>
        </span>
      </Link>
    </li>
  );
}

type TripSectionId = "paid" | "unpaid" | "now" | "past" | "future";

export function UserAccountMenu() {
  const { t } = useI18n();
  const SECTION_ORDER: { id: TripSectionId; label: string; hint: string }[] = [
    { id: "paid", label: t("account.secPaid"), hint: t("account.secPaidHint") },
    { id: "unpaid", label: t("account.secUnpaid"), hint: t("account.secUnpaidHint") },
    { id: "now", label: t("account.secNow"), hint: t("account.secNowHint") },
    { id: "future", label: t("account.secFuture"), hint: t("account.secFutureHint") },
    { id: "past", label: t("account.secPast"), hint: t("account.secPastHint") },
  ];
  const { user } = useUser();
  const { signOut } = useClerk();
  const [open, setOpen] = useState(false);
  const [tripsOpen, setTripsOpen] = useState(false);
  const [openSection, setOpenSection] = useState<TripSectionId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const trips = useQuery(api.trips.listMyTrips);

  const buckets = useMemo(() => {
    if (trips === undefined) {
      return null;
    }
    const paid: Doc<"trips">[] = [];
    const unpaid: Doc<"trips">[] = [];
    const now: Doc<"trips">[] = [];
    const future: Doc<"trips">[] = [];
    const past: Doc<"trips">[] = [];
    for (const t of trips) {
      if (t.paymentStatus === "paid") paid.push(t);
      else unpaid.push(t);
      switch (timeBucket(t)) {
        case "now":
          now.push(t);
          break;
        case "future":
          future.push(t);
          break;
        case "past":
          past.push(t);
          break;
        default:
          break;
      }
    }
    return { paid, unpaid, now, future, past };
  }, [trips]);

  const tripsLoading = trips === undefined;

  const sectionTrips = (id: TripSectionId): Doc<"trips">[] => {
    if (!buckets) return [];
    return buckets[id];
  };

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setTripsOpen(false);
      setOpenSection(null);
    }
  }, [open]);

  const initials = useMemo(() => {
    const first = user?.firstName?.trim()?.[0];
    const last = user?.lastName?.trim()?.[0];
    if (first && last) return `${first}${last}`.toUpperCase();
    if (first) return first.slice(0, 2).toUpperCase();
    const email = user?.primaryEmailAddress?.emailAddress;
    if (email) return email.slice(0, 2).toUpperCase();
    return "?";
  }, [user]);

  const img = user?.imageUrl;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-outline-variant/40 bg-surface-container-low shadow-sm transition hover:border-secondary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t("account.menuAria")}
      >
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element -- Clerk CDN; avoid remotePatterns churn
          <img src={img} alt="" className="h-full w-full object-cover" width={40} height={40} />
        ) : (
          <span className="font-headline text-sm font-bold text-secondary">{initials}</span>
        )}
      </button>

      {open ? (
        <div
          className="absolute right-0 z-100 mt-2 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-outline-variant/40 bg-white py-2 shadow-[0_24px_48px_rgba(15,23,42,0.12)]"
          role="menu"
        >
          <div className="border-b border-outline-variant/20 px-4 py-3">
            <p className="truncate font-headline text-sm font-bold text-on-surface">
              {user?.fullName || t("account.signedIn")}
            </p>
            <p className="truncate text-xs text-on-surface-variant">
              {user?.primaryEmailAddress?.emailAddress}
            </p>
          </div>

          <div className="px-2 pt-2">
            <button
              type="button"
              className="flex w-full items-center justify-between rounded-xl px-2 py-2.5 text-left transition hover:bg-secondary/10"
              onClick={() => setTripsOpen((v) => !v)}
              aria-expanded={tripsOpen}
            >
              <span className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[22px] text-secondary">luggage</span>
                <span className="font-headline text-sm font-bold text-on-surface">{t("account.trips")}</span>
              </span>
              <span
                className={`material-symbols-outlined text-on-surface-variant transition ${tripsOpen ? "rotate-180" : ""}`}
              >
                expand_more
              </span>
            </button>

            {tripsOpen ? (
              <div className="border-t border-outline-variant/15 pb-2 pt-1">
                {tripsLoading ? (
                  <p className="px-3 py-3 text-xs text-on-surface-variant">{t("account.loadingTrips")}</p>
                ) : trips.length === 0 ? (
                  <Link
                    href="/plan"
                    className="mx-1 block rounded-lg px-3 py-3 text-center text-sm font-semibold text-secondary hover:bg-secondary/10"
                    onClick={() => setOpen(false)}
                  >
                    {t("account.planTrip")}
                  </Link>
                ) : (
                  <div className="space-y-0.5">
                    {SECTION_ORDER.map((sec) => {
                      const list = sectionTrips(sec.id);
                      const expanded = openSection === sec.id;
                      return (
                        <div key={sec.id} className="rounded-lg bg-surface-container-low/70">
                          <button
                            type="button"
                            className="flex w-full items-center justify-between gap-2 px-2 py-2 text-left"
                            onClick={() => setOpenSection((s) => (s === sec.id ? null : sec.id))}
                            aria-expanded={expanded}
                          >
                            <div className="min-w-0">
                              <span className="font-headline text-xs font-bold uppercase tracking-wider text-on-surface">
                                {sec.label}
                              </span>
                              <span className="ml-2 text-[10px] text-on-surface-variant">{sec.hint}</span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <span className="rounded-full bg-white/90 px-2 py-0.5 font-headline text-[10px] font-bold tabular-nums text-secondary">
                                {list.length}
                              </span>
                              <span
                                className={`material-symbols-outlined text-lg text-on-surface-variant ${expanded ? "rotate-180" : ""}`}
                              >
                                expand_more
                              </span>
                            </div>
                          </button>
                          {expanded ? (
                            <ul className="max-h-36 overflow-y-auto border-t border-outline-variant/10 pb-1">
                              {list.length === 0 ? (
                                <li className="px-3 py-2 text-xs text-on-surface-variant">{t("account.noneInGroup")}</li>
                              ) : (
                                list.map((tripDoc) => (
                                  <TripLinkRow key={`${sec.id}-${tripDoc._id}`} tripDoc={tripDoc} t={t} />
                                ))
                              )}
                            </ul>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="mt-1 border-t border-outline-variant/20 px-2 py-2">
            <Link
              href="/how-it-works"
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-on-surface transition hover:bg-secondary/10"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant">help</span>
              {t("account.howItWorks")}
            </Link>
            <Link
              href="/account"
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-on-surface transition hover:bg-secondary/10"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant">manage_accounts</span>
              {t("account.account")}
            </Link>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-on-surface transition hover:bg-red-50"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                void signOut({ redirectUrl: "/" });
              }}
            >
              <span className="material-symbols-outlined text-[20px] text-red-700/80">logout</span>
              {t("account.logOut")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
