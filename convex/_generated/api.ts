/* eslint-disable */
/**
 * Generated API for Convex functions.
 * This file provides type-safe function references for testing.
 */
import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

import * as users from "../users";
import * as accounts from "../accounts";
import * as keys from "../keys";
import * as claudeSubscriptions from "../claudeSubscriptions";
import * as administrators from "../administrators";

/**
 * A utility for referencing Convex functions in your app's API.
 */
declare const fullApi: ApiFromModules<{
  users: typeof users;
  accounts: typeof accounts;
  keys: typeof keys;
  claudeSubscriptions: typeof claudeSubscriptions;
  administrators: typeof administrators;
}>;
declare const fullApiWithMounts: typeof fullApi;

export declare const api: FilterApi<
  typeof fullApiWithMounts,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApiWithMounts,
  FunctionReference<any, "internal">
>;

export const components = {};
