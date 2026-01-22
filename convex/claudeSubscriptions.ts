import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Mutations
export const create = mutation({
  args: {
    userId: v.id("users"),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    planType: v.optional(v.string()),
    authType: v.union(v.literal("subscription"), v.literal("api_key")),
    scopes: v.optional(v.array(v.string())),
    email: v.optional(v.string()),
    organizationId: v.optional(v.string()),
    organizationName: v.optional(v.string()),
    tokenType: v.literal("oauth"),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("claudeSubscriptions", {
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("claudeSubscriptions"),
    accessToken: v.optional(v.string()),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    planType: v.optional(v.string()),
    scopes: v.optional(v.array(v.string())),
    email: v.optional(v.string()),
    organizationId: v.optional(v.string()),
    organizationName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([_, v]) => v !== undefined)
    );
    await ctx.db.patch(id, {
      ...filtered,
      updatedAt: Date.now(),
    });
  },
});

export const updateTokens = mutation({
  args: {
    id: v.id("claudeSubscriptions"),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, ...tokenData } = args;
    await ctx.db.patch(id, {
      ...tokenData,
      updatedAt: Date.now(),
    });
  },
});

export const updatePlanType = mutation({
  args: {
    id: v.id("claudeSubscriptions"),
    planType: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      planType: args.planType,
      updatedAt: Date.now(),
    });
  },
});

export const updateOrganization = mutation({
  args: {
    id: v.id("claudeSubscriptions"),
    organizationId: v.optional(v.string()),
    organizationName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...orgData } = args;
    await ctx.db.patch(id, {
      ...orgData,
      updatedAt: Date.now(),
    });
  },
});

export const extendExpiration = mutation({
  args: {
    id: v.id("claudeSubscriptions"),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      expiresAt: args.expiresAt,
      updatedAt: Date.now(),
    });
  },
});

export const upsert = mutation({
  args: {
    userId: v.id("users"),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    planType: v.optional(v.string()),
    authType: v.union(v.literal("subscription"), v.literal("api_key")),
    scopes: v.optional(v.array(v.string())),
    email: v.optional(v.string()),
    organizationId: v.optional(v.string()),
    organizationName: v.optional(v.string()),
    tokenType: v.literal("oauth"),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("claudeSubscriptions")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();

    if (existing) {
      const { userId, ...updates } = args;
      await ctx.db.patch(existing._id, {
        ...updates,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("claudeSubscriptions", {
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("claudeSubscriptions") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

export const removeByUser = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const subscription = await ctx.db
      .query("claudeSubscriptions")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();
    if (subscription) {
      await ctx.db.delete(subscription._id);
    }
  },
});

// Queries
export const getById = query({
  args: { id: v.id("claudeSubscriptions") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const getByUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("claudeSubscriptions")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();
  },
});

export const isExpired = query({
  args: { id: v.id("claudeSubscriptions") },
  handler: async (ctx, args) => {
    const subscription = await ctx.db.get(args.id);
    if (!subscription || !subscription.expiresAt) return false;
    return subscription.expiresAt < Date.now();
  },
});
