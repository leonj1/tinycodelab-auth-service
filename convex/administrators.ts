import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Mutations
export const create = mutation({
  args: {
    username: v.string(),
  },
  handler: async (ctx, args) => {
    // Check for existing admin with same username
    const existing = await ctx.db
      .query("administrators")
      .withIndex("by_username", (q) => q.eq("username", args.username))
      .first();

    if (existing) {
      throw new Error("Administrator with this username already exists");
    }

    return await ctx.db.insert("administrators", {
      username: args.username,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { username: v.string() },
  handler: async (ctx, args) => {
    const admin = await ctx.db
      .query("administrators")
      .withIndex("by_username", (q) => q.eq("username", args.username))
      .first();
    if (admin) {
      await ctx.db.delete(admin._id);
    }
    // Silent success if not found (idempotent)
  },
});

export const removeById = mutation({
  args: { id: v.id("administrators") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

// Queries
export const getById = query({
  args: { id: v.id("administrators") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const getByUsername = query({
  args: { username: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("administrators")
      .withIndex("by_username", (q) => q.eq("username", args.username))
      .first();
  },
});

export const isAdmin = query({
  args: { username: v.string() },
  handler: async (ctx, args) => {
    const admin = await ctx.db
      .query("administrators")
      .withIndex("by_username", (q) => q.eq("username", args.username))
      .first();
    return admin !== null;
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("administrators").collect();
  },
});

export const count = query({
  args: {},
  handler: async (ctx) => {
    const admins = await ctx.db.query("administrators").collect();
    return admins.length;
  },
});
