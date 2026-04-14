import Link from "next/link";
import Image from "next/image";
import { VibeShell } from "@/components/layout/VibeShell";
import { VibeGrid } from "@/components/vibe/VibeGrid";

export default function HomePage() {
  return (
    <VibeShell>
      <main className="mx-auto max-w-6xl px-5 pt-24 pb-28 md:px-10 md:pb-24">
        <div className="mb-10 md:mb-12">
          <span className="text-xs font-bold uppercase tracking-[0.05em] text-[#873da6]">
            Curated Selection
          </span>
          <h1 className="font-[family-name:var(--font-lexend)] mt-2 mb-3 text-4xl font-black leading-tight tracking-tight text-[#1b1b1d] md:text-5xl">
            Select your <span className="text-[#873da6]">frequency.</span>
          </h1>
          <p className="max-w-xl text-base font-medium text-[#45464d] md:text-[1.05rem]">
            Choose the energy of your next mystery journey. We handle the logistics; you embrace the
            unknown.
          </p>
        </div>

        <VibeGrid />

        <div className="relative mt-16 flex flex-col items-center justify-between gap-6 overflow-hidden rounded-xl bg-[#000104] p-6 shadow-xl md:mt-20 md:flex-row md:gap-8 md:p-10">
          <div className="relative z-10 text-center md:text-left">
            <h2 className="font-[family-name:var(--font-lexend)] mb-3 text-2xl font-black text-white md:text-3xl">
              Can&apos;t decide?
            </h2>
            <p className="max-w-md text-base text-white/70 md:text-[1.05rem]">
              Start with constraints — departure, weekend window, budget — and we&apos;ll match a US
              destination to your vibe (revealed before you fly).
            </p>
            <Link
              href="/plan"
              className="mt-6 inline-block rounded-xl bg-[#873da6] px-8 py-3 text-sm font-black text-white transition-all hover:bg-[#873da6]/90 md:mt-7"
            >
              BUILD MY MYSTERY
            </Link>
          </div>
          <div className="relative z-10 flex w-full shrink-0 justify-center md:w-auto -space-x-3">
            <div className="h-28 w-[5.25rem] rotate-[-10deg] overflow-hidden rounded-lg border-[3px] border-[#000104]">
              <Image
                src="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=80"
                alt="Mountain landscape"
                width={96}
                height={128}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="h-28 w-[5.25rem] translate-y-3 rotate-[5deg] overflow-hidden rounded-lg border-[3px] border-[#000104] md:translate-y-4">
              <Image
                src="https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=600&q=80"
                alt="City skyline at dusk"
                width={96}
                height={128}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="h-28 w-[5.25rem] rotate-[-5deg] overflow-hidden rounded-lg border-[3px] border-[#000104]">
              <Image
                src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80"
                alt="Tropical beach with palm trees"
                width={96}
                height={128}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] opacity-10 [background-size:20px_20px]" />
        </div>
      </main>
    </VibeShell>
  );
}
