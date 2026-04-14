/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as demoReveal from "../demoReveal.js";
import type * as duffelRest from "../duffelRest.js";
import type * as geo from "../geo.js";
import type * as itinerary from "../itinerary.js";
import type * as revealBuild from "../revealBuild.js";
import type * as tripValidators from "../tripValidators.js";
import type * as trips from "../trips.js";
import type * as vibes_catalog from "../vibes/catalog.js";
import type * as weather from "../weather.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  demoReveal: typeof demoReveal;
  duffelRest: typeof duffelRest;
  geo: typeof geo;
  itinerary: typeof itinerary;
  revealBuild: typeof revealBuild;
  tripValidators: typeof tripValidators;
  trips: typeof trips;
  "vibes/catalog": typeof vibes_catalog;
  weather: typeof weather;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
