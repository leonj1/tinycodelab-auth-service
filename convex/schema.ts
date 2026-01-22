import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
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
    createdAt: v.number(),
    updatedAt: v.number(),
    lastLoginAt: v.number(),
  }).index("by_provider_externalId", ["provider", "externalId"]),

  accounts: defineTable({
    userId: v.id("users"),
    provider: v.literal("github"),
    externalUserId: v.string(),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    scope: v.optional(v.string()),
    username: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_provider", ["userId", "provider"])
    .index("by_provider_externalUserId", ["provider", "externalUserId"]),

  keys: defineTable({
    userId: v.id("users"),
    provider: v.union(
      v.literal("anthropic"),
      v.literal("openai"),
      v.literal("cursor"),
      v.literal("gemini"),
      v.literal("aigateway"),
      v.literal("factoryai"),
      v.literal("opencode"),
      v.literal("zai")
    ),
    value: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId_provider", ["userId", "provider"]),

  claudeSubscriptions: defineTable({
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
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  administrators: defineTable({
    username: v.string(),
    createdAt: v.number(),
  }).index("by_username", ["username"]),
});
