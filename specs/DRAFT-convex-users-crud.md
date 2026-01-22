# DRAFT: Convex Users CRUD Operations

> Status: DRAFT
> Created: 2026-01-22
> Parent Task: 1. PostgreSQL to Convex Database Migration
> Sub-Task: 1.2

## Root Request Traceability
**Root**: "Replace postgres db dependency with convex database..."
**This sub-task traces to**: "replace postgres" + "convex" - migrates users table operations

## Scope Assessment

**Stopping Criteria Check**: Can I write `assert(primitive, functionUnderTest())`?
- YES: `assert("string", typeof userId)` for create
- YES: `assert(true, user !== null)` for getById
- YES: `assert(null, getByExternalId("github", "nonexistent"))` for missing
- YES: `assert("new_token", updatedUser.accessToken)` for update

**Verdict**: Leaf node. Proceed to implementation.

---

## Drizzle to Convex Function Mapping

| Drizzle Function | Convex Equivalent | Type |
|------------------|-------------------|------|
| `upsertUser()` | `users.upsert` | mutation |
| `getUserById()` | `users.getById` | query |
| `getUserByExternalId()` | `users.getByExternalId` | query |
| `getUserByGitHubConnection()` | `users.getByGitHubConnection` | query |
| `isAdministrator()` | `users.isAdmin` | query |
| (new) create | `users.create` | mutation |
| (new) update | `users.update` | mutation |
| (new) delete | `users.remove` | mutation |
| (new) list | `users.list` | query |

---

## Interfaces Needed

### Input Types

```typescript
// convex/users.ts

// Create input - all required fields for new user
interface CreateUserInput {
  provider: "github" | "vercel";
  externalId: string;
  accessToken: string;
  refreshToken?: string;
  scope?: string;
  username: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
  siteAdmin: boolean;
}

// Update input - partial update with ID
interface UpdateUserInput {
  id: Id<"users">;
  accessToken?: string;
  refreshToken?: string;
  scope?: string;
  username?: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
  siteAdmin?: boolean;
}

// Upsert input - same as create, system handles find-or-create
type UpsertUserInput = CreateUserInput;
```

### Output Types

```typescript
// Full user document (Convex auto-generates _id and _creationTime)
interface User {
  _id: Id<"users">;
  _creationTime: number;
  provider: "github" | "vercel";
  externalId: string;
  accessToken: string;
  refreshToken?: string;
  scope?: string;
  username: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
  siteAdmin: boolean;
  createdAt: number;
  updatedAt: number;
  lastLoginAt: number;
}
```

---

## Function Signatures

### Mutations (convex/users.ts)

```typescript
// CREATE - Insert new user, fail if provider+externalId exists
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
  returns: v.id("users"),
  handler: async (ctx, args) => {
    // 1. Check uniqueness: provider + externalId
    // 2. Insert with timestamps
    // 3. Return Id<"users">
  },
});

// UPDATE - Update existing user by ID
export const update = mutation({
  args: {
    id: v.id("users"),
    accessToken: v.optional(v.string()),
    refreshToken: v.optional(v.string()),
    scope: v.optional(v.string()),
    username: v.optional(v.string()),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    siteAdmin: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    // 1. Patch document with non-undefined fields
    // 2. Update updatedAt timestamp
  },
});

// UPDATE TOKENS - Specialized for login flow
export const updateTokens = mutation({
  args: {
    id: v.id("users"),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    scope: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    // 1. Update token fields
    // 2. Update updatedAt AND lastLoginAt
  },
});

// UPSERT - Find by provider+externalId or create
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
  returns: v.id("users"),
  handler: async (ctx, args) => {
    // 1. Query by provider+externalId index
    // 2. If exists: update tokens + profile, return existing ID
    // 3. If not: insert new, return new ID
    // 4. Special case: GitHub account linking (check accounts table)
  },
});

// DELETE - Remove user by ID
export const remove = mutation({
  args: { id: v.id("users") },
  returns: v.null(),
  handler: async (ctx, args) => {
    // 1. Delete document
    // Note: cascade deletes handled in sub-task 1.7
  },
});
```

### Queries (convex/users.ts)

```typescript
// GET BY ID
export const getById = query({
  args: { id: v.id("users") },
  returns: v.union(userValidator, v.null()),
  handler: async (ctx, args) => {
    // ctx.db.get(args.id)
  },
});

// GET BY PROVIDER + EXTERNAL ID
export const getByExternalId = query({
  args: {
    provider: v.union(v.literal("github"), v.literal("vercel")),
    externalId: v.string(),
  },
  returns: v.union(userValidator, v.null()),
  handler: async (ctx, args) => {
    // Use index: by_provider_externalId
  },
});

// GET BY GITHUB CONNECTION (via accounts table)
export const getByGitHubConnection = query({
  args: { githubExternalId: v.string() },
  returns: v.union(userValidator, v.null()),
  handler: async (ctx, args) => {
    // 1. Query accounts by provider=github, externalUserId
    // 2. If found, fetch user by account.userId
  },
});

// IS ADMINISTRATOR
export const isAdmin = query({
  args: { username: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    // 1. Query users by username
    // 2. Return user.siteAdmin or false
  },
});

// LIST ALL (for testing/admin)
export const list = query({
  args: {},
  returns: v.array(userValidator),
  handler: async (ctx) => {
    // ctx.db.query("users").collect()
  },
});
```

---

## Error Handling

| Scenario | Error Type | Message |
|----------|------------|---------|
| Create duplicate provider+externalId | ConvexError | "User with provider {p} and externalId {e} already exists" |
| Update non-existent user | ConvexError | "User not found" |
| Delete non-existent user | Silent (idempotent) | - |
| Invalid ID format | Convex validation | Auto-handled by v.id() |

```typescript
import { ConvexError } from "convex/values";

// Usage in mutation
if (existing) {
  throw new ConvexError({
    code: "DUPLICATE_USER",
    message: `User with provider ${args.provider} and externalId ${args.externalId} already exists`,
  });
}
```

---

## Logic Flow: Upsert (most complex)

```
upsert(provider, externalId, ...data):
  1. existing = db.query("users")
       .withIndex("by_provider_externalId", q =>
         q.eq("provider", provider).eq("externalId", externalId))
       .unique()

  2. IF existing:
       db.patch(existing._id, {
         accessToken, refreshToken, scope,
         username, email, name, avatarUrl,
         updatedAt: Date.now(),
         lastLoginAt: Date.now()
       })
       RETURN existing._id

  3. IF provider === "github":
       linkedAccount = db.query("accounts")
         .withIndex("by_provider_externalUserId", q =>
           q.eq("provider", "github").eq("externalUserId", externalId))
         .unique()

       IF linkedAccount:
         db.patch(linkedAccount.userId, {
           updatedAt: Date.now(),
           lastLoginAt: Date.now()
         })
         RETURN linkedAccount.userId

  4. newId = db.insert("users", {
       provider, externalId, accessToken, refreshToken, scope,
       username, email, name, avatarUrl, siteAdmin,
       createdAt: Date.now(),
       updatedAt: Date.now(),
       lastLoginAt: Date.now()
     })
     RETURN newId
```

---

## Files to Create

| File | Purpose | Lines |
|------|---------|-------|
| `convex/users.ts` | All user mutations + queries | ~180 |

**Total**: 1 file, ~180 lines

---

## BDD Scenario Coverage (13 scenarios)

| Scenario | Function | Assertion |
|----------|----------|-----------|
| Create GitHub user | `users.create` | returns Id, timestamps set |
| Create Vercel user | `users.create` | provider = "vercel" |
| Create with all optional fields | `users.create` | email, name, avatarUrl, siteAdmin |
| Find by identifier | `users.getById` | returns user |
| Find by provider+externalId | `users.getByExternalId` | returns user |
| Find non-existent returns null | `users.getByExternalId` | returns null |
| Update tokens on login | `users.updateTokens` | accessToken updated, timestamps updated |
| Update profile | `users.update` | email, name, avatarUrl updated |
| Upsert creates new | `users.upsert` | new user created |
| Upsert updates existing | `users.upsert` | existing user updated, no duplicate |
| Delete user | `users.remove` | user no longer exists |
| Duplicate fails | `users.create` | throws ConvexError |
| List empty | `users.list` | returns [] |

---

## Context Budget

- Files to read: 2 (~150 lines - schema + existing users.ts)
- New code to write: ~180 lines
- Test code to write: ~200 lines (step definitions for 13 scenarios)
- Estimated context usage: ~20%

---

## Dependencies

- Sub-task 1.1 (Convex schema) - **COMPLETED**
- `convex/schema.ts` must have users table with `by_provider_externalId` index
- Accounts table needed for `getByGitHubConnection` (query only, no mutations)
