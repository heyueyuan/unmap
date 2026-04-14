"use client";

import { UserProfile } from "@clerk/nextjs";
import { VibeShell } from "@/components/layout/VibeShell";

export default function AccountPage() {
  return (
    <VibeShell>
      <main className="mx-auto flex justify-center px-4 pb-28 pt-24">
        <UserProfile
          routing="hash"
          appearance={{
            variables: { borderRadius: "1rem" },
            elements: {
              rootBox: "mx-auto w-full",
              card: "shadow-lg",
            },
          }}
        />
      </main>
    </VibeShell>
  );
}
