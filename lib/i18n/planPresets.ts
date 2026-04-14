import type { Locale } from "./messages";

export const SPECIAL_PRESETS: Record<Locale, readonly string[]> = {
  en: ["No Red Meat", "Quiet Zones Only", "High Speed WiFi"],
  zh: ["不吃红肉", "只要安静区", "高速 Wi‑Fi"],
};

export const EXCLUSION_PRESETS: Record<Locale, readonly string[]> = {
  en: [
    "No ski / mountain-only",
    "No Vegas-style party strips",
    "No extreme heat",
  ],
  zh: ["不要滑雪/只要山区", "不要拉斯维加斯式派对街", "不要极端高温"],
};
