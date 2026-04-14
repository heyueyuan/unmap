import type { Metadata } from "next";
import { HowItWorksContent } from "./HowItWorksContent";

export const metadata: Metadata = {
  title: "如何运作 | Unmap",
  description:
    "Pick a vibe, set your rules, then we match a blind-box trip to real flights—神秘页预览，临近出发揭晓目的地与旅程。",
};

export default function HowItWorksPage() {
  return <HowItWorksContent />;
}
