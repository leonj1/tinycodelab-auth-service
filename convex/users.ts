import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Mutations
export const create = mutation({
  args: {
    provider: v.union(v.literal("github"), v.literal("vercel")),
    externalId: v.string(),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    scope: v.optional(v.string()),
    username: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    siteAdmin: v.boolean(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("users", {
      ...args,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("users"),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    await ctx.db.patch(id, {
      ...updates,
      updatedAt: Date.now(),
    });
  },
});

export const updateTokens = mutation({
  args: {
    id: v.id("users"),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    scope: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...tokenData } = args;
    const now = Date.now();
    await ctx.db.patch(id, {
      ...tokenData,
      updatedAt: now,
      lastLoginAt: now,
    });
  },
});

export const upsert = mutation({
  args: {
    provider: v.union(v.literal("github"), v.literal("vercel")),
    externalId: v.string(),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    scope: v.optional(v.string()),
    username: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    siteAdmin: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { provider, externalId } = args;
    const now = Date.now();

    // Check if user exists by provider+externalId
    const existing = await ctx.db
      .query("users")
      .withIndex("by_provider_externalId", (q) =>
        q.eq("provider", provider).eq("externalId", externalId)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        accessToken: args.accessToken,
        refreshToken: args.refreshToken,
        scope: args.scope,
        username: args.username,
        email: args.email,
        name: args.name,
        avatarUrl: args.avatarUrl,
        updatedAt: now,
        lastLoginAt: now,
      });
      return existing._id;
    }

    // For GitHub, check if account already linked to another user
    if (provider === "github") {
      const existingAccount = await ctx.db
        .query("accounts")
        .withIndex("by_provider_externalUserId", (q) =>
          q.eq("provider", "github").eq("externalUserId", externalId)
        )
        .first();

      if (existingAccount) {
        console.log(
          "GitHub account already linked to user",
          { externalId, userId: existingAccount.userId }
        );

        await ctx.db.patch(existingAccount.userId, {
          updatedAt: now,
          lastLoginAt: now,
        });
        return existingAccount.userId;
      }
    }

    // Create new user
    return await ctx.db.insert("users", {
      ...args,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("users") },
  handler: async (ctx, args) => {
    // Cascade delete related records
    // Delete accounts
    const accounts = await ctx.db
      .query("accounts")
      .withIndex("by_userId_provider", (q) => q.eq("userId", args.id))
      .collect();
    for (const account of accounts) {
      await ctx.db.delete(account._id);
    }

    // Delete keys
    const keys = await ctx.db
      .query("keys")
      .withIndex("by_userId_provider", (q) => q.eq("userId", args.id))
      .collect();
    for (const key of keys) {
      await ctx.db.delete(key._id);
    }

    // Delete claude subscriptions
    const subscriptions = await ctx.db
      .query("claudeSubscriptions")
      .withIndex("by_userId", (q) => q.eq("userId", args.id))
      .collect();
    for (const sub of subscriptions) {
      await ctx.db.delete(sub._id);
    }

    // Delete user
    await ctx.db.delete(args.id);
  },
});

// Queries
export const getById = query({
  args: { id: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const getByExternalId = query({
  args: {
    provider: v.union(v.literal("github"), v.literal("vercel")),
    externalId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_provider_externalId", (q) =>
        q.eq("provider", args.provider).eq("externalId", args.externalId)
      )
      .first();
  },
});

export const getByGitHubConnection = query({
  args: { githubExternalId: v.string() },
  handler: async (ctx, args) => {
    const account = await ctx.db
      .query("accounts")
      .withIndex("by_provider_externalUserId", (q) =>
        q.eq("provider", "github").eq("externalUserId", args.githubExternalId)
      )
      .first();

    if (!account) return null;
    return await ctx.db.get(account.userId);
  },
});

export const isAdmin = query({
  args: { username: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("username"), args.username))
      .first();
    return user?.siteAdmin ?? false;
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("users").collect();
  },
});
