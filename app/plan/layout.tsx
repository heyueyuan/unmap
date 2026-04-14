import { Suspense } from "react";

export const dynamic = "force-dynamic";

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PlanFallback />}>{children}</Suspense>;
}

function PlanFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fbf8fb] text-[#45464d]">
      Loading planner…
    </div>
  );
}
