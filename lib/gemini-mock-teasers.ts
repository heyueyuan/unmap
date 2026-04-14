/** Example Gemini-shaped teasers when ENABLE_GEMINI is false or as fallbacks. */
export const GEMINI_MOCK_TEASERS = [
  {
    vibe_confirmation:
      "Salt air, pastel streets, and slow mornings — this route rewards curiosity without naming the prize.",
    weather_hint: "Highs in the mid 70s°F · pack a light jacket for evening breezes.",
    flight_info: "Under 3h nonstop typical · morning departures common on this corridor.",
    price_value: "~15–22% under median for comparable weekends (estimate).",
    card_benefit_highlight:
      "Chase Sapphire Reserve: Priority Pass at major hubs; Amex Platinum: hotel credits where booked direct.",
  },
  {
    vibe_confirmation:
      "Desert light, wide skies, and room to breathe — tuned for escape energy without spoiling coordinates.",
    weather_hint: "Dry heat · highs near 88°F — sun gear and hydration priority.",
    flight_info: "4–5h with one stop common · redeye options sometimes cheaper.",
    price_value: "~12% below your budget ceiling vs recent searches (estimate).",
    card_benefit_highlight:
      "Capital One Venture X: portal earnings on flights; lounge access at selected airports.",
  },
  {
    vibe_confirmation:
      "Riverfront walks, live music spillover, and a city that stays up late — built for vibe mode.",
    weather_hint: "Humid subtropical · thunderstorms possible — umbrella + breathable layers.",
    flight_info: "2h block nonstop available · afternoon banks busier at this hub.",
    price_value: "~20% savings vs typical Friday departures (estimate).",
    card_benefit_highlight:
      "Amex Platinum: Fine Hotels + on eligible bookings; Delta SkyMiles tie-ins if flying DL.",
  },
] as const;

export function pickMockTeaser(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return GEMINI_MOCK_TEASERS[h % GEMINI_MOCK_TEASERS.length]!;
}
