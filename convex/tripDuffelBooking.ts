import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { bookRoundTripSandboxOrder } from "./duffelRest";

type BookDuffelResult =
  | { ok: true; skipped: "already_booked"; orderId: string }
  | { ok: true; orderId: string; bookingReference?: string };

/** After checkout: creates a Duffel sandbox order (balance) for the trip's route. */
export const bookDuffelFlightOrder = action({
  args: { tripId: v.id("trips") },
  handler: async (ctx, { tripId }): Promise<BookDuffelResult> => {
    const ident = await ctx.auth.getUserIdentity();
    if (!ident) throw new Error("Not authenticated");

    const trip: Doc<"trips"> | null = await ctx.runQuery(
      internal.trips.getTripForPlanInternal,
      {
      tripId,
        userId: ident.subject,
      },
    );
    if (!trip) throw new Error("Trip not found");
    if (!trip.destinationIata) {
      throw new Error(
        "Destination is not ready yet — wait for planning to finish, then try again.",
      );
    }
    if (trip.duffelBooking?.orderId) {
      return {
        ok: true as const,
        skipped: "already_booked" as const,
        orderId: trip.duffelBooking.orderId,
      };
    }

    const identEmail = (ident as { email?: string }).email?.trim();
    const email =
      identEmail ||
      process.env.DUFFEL_BOOKING_EMAIL?.trim() ||
      "unmap-sandbox@example.com";

    try {
      const booking = await bookRoundTripSandboxOrder({
        origin: trip.originIata.toUpperCase(),
        destination: trip.destinationIata.toUpperCase(),
        departureDate: trip.departureDate,
        returnDate: trip.returnDate,
        passengerEmail: email,
      });
      await ctx.runMutation(internal.trips.patchDuffelBookingInternal, {
        tripId,
        booking,
        clearError: true,
      });
      return {
        ok: true as const,
        orderId: booking.orderId,
        bookingReference: booking.bookingReference,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await ctx.runMutation(internal.trips.patchDuffelBookingInternal, {
        tripId,
        error: msg,
      });
      throw new Error(msg);
    }
  },
});
