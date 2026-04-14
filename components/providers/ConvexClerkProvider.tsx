"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { MissingConvex } from "./MissingConvex";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

export function ConvexClerkProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <I18nProvider>
      {!convex ? (
        <MissingConvex />
      ) : (
        <ClerkProvider>
          <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
            {children}
          </ConvexProviderWithClerk>
        </ClerkProvider>
      )}
    </I18nProvider>
  );
}
