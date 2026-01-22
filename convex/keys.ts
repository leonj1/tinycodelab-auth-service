import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const providerValidator = v.union(
  v.literal("anthropic"),
  v.literal("openai"),
  v.literal("cursor"),
  v.literal("gemini"),
  v.literal("aigateway"),
  v.literal("factoryai"),
  v.literal("opencode"),
  v.literal("zai")
);

// Mutations
export const create = mutation({
  args: {
    userId: v.id("users"),
    provider: providerValidator,
    value: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("keys", {
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("keys"),
    value: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      value: args.value,
      updatedAt: Date.now(),
    });
  },
});

export const upsert = mutation({
  args: {
    userId: v.id("users"),
    provider: providerValidator,
    value: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("keys")
      .withIndex("by_userId_provider", (q) =>
        q.eq("userId", args.userId).eq("provider", args.provider)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.value,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("keys", {
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("keys") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

export const removeByUserAndProvider = mutation({
  args: {
    userId: v.id("users"),
    provider: providerValidator,
  },
  handler: async (ctx, args) => {
    const key = await ctx.db
      .query("keys")
      .withIndex("by_userId_provider", (q) =>
        q.eq("userId", args.userId).eq("provider", args.provider)
      )
      .first();
    if (key) {
      await ctx.db.delete(key._id);
    }
  },
});

export const removeAllByUser = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const keys = await ctx.db
      .query("keys")
      .withIndex("by_userId_provider", (q) => q.eq("userId", args.userId))
      .collect();
    for (const key of keys) {
      await ctx.db.delete(key._id);
    }
  },
});

export const updateUserId = mutation({
  args: {
    currentUserId: v.id("users"),
    newUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const keys = await ctx.db
      .query("keys")
      .withIndex("by_userId_provider", (q) => q.eq("userId", args.currentUserId))
      .collect();
    const now = Date.now();
    for (const key of keys) {
      await ctx.db.patch(key._id, {
        userId: args.newUserId,
        updatedAt: now,
      });
    }
  },
});

// Queries
export const getById = query({
  args: { id: v.id("keys") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const getByUserAndProvider = query({
  args: {
    userId: v.id("users"),
    provider: providerValidator,
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("keys")
      .withIndex("by_userId_provider", (q) =>
        q.eq("userId", args.userId).eq("provider", args.provider)
      )
      .first();
  },
});

export const listByUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("keys")
      .withIndex("by_userId_provider", (q) => q.eq("userId", args.userId))
      .collect();
  },
});

export const countByUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const keys = await ctx.db
      .query("keys")
      .withIndex("by_userId_provider", (q) => q.eq("userId", args.userId))
      .collect();
    return keys.length;
  },
});
