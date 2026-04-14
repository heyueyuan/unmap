"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

export function ConvexClerkProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!convex) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fbf8fb] p-6 text-center">
        <p className="text-slate-600 max-w-md">
          Set{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">
            NEXT_PUBLIC_CONVEX_URL
          </code>{" "}
          in <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">.env.local</code>{" "}
          after running <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">npx convex dev</code>.
        </p>
      </div>
    );
  }

  return (
    <ClerkProvider>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
