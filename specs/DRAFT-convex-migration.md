# DRAFT: PostgreSQL to Convex Database Migration

> Status: DRAFT - Requires Decomposition
> Created: 2026-01-22

## Root Request
"Replace postgres db dependency with convex database. Create integration test that MUST use local convex db. No mocking allowed."

## Scope Assessment

**This task is TOO BIG for atomic implementation.**

Cannot write single primitive assertion for:
- Schema migration + client replacement + query rewriting + integration tests

**Decision: DECOMPOSE into sub-tasks**

---

## Current Architecture

### Tech Stack
- **Framework**: Hono (TypeScript)
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM
- **Connection**: `postgres` driver with pooling

### Database Schema (5 Tables)

| Table | Primary Key | Foreign Keys | Unique Constraints |
|-------|-------------|--------------|-------------------|
| `users` | `id` (text) | - | `(provider, external_id)` |
| `accounts` | `id` (text) | `user_id -> users.id` | `(user_id, provider)` |
| `keys` | `id` (text) | `user_id -> users.id` | `(user_id, provider)` |
| `claudeSubscriptions` | `id` (text) | `user_id -> users.id` | - |
| `administrators` | `id` (text) | - | `username` |

### Current Files
```
src/lib/db/
  schema.ts      - Drizzle table definitions + Zod schemas
  client.ts      - Postgres connection + Drizzle instance
  users.ts       - User CRUD operations
```

---

## Target Architecture

### Tech Stack Delta
| Component | Current | Target |
|-----------|---------|--------|
| Database | PostgreSQL | Convex |
| ORM | Drizzle ORM | Convex SDK |
| Schema | `drizzle-orm/pg-core` | `convex/schema.ts` |
| Client | `drizzle(postgres())` | `ConvexClient` |
| Queries | SQL via Drizzle | Convex functions |

### Convex Structure
```
convex/
  schema.ts           - Table definitions
  users.ts            - User mutations/queries
  accounts.ts         - Account mutations/queries
  keys.ts             - Key mutations/queries
  claudeSubscriptions.ts - Subscription mutations/queries
  administrators.ts   - Admin mutations/queries
src/lib/db/
  convex-client.ts    - Convex client wrapper
  users.ts            - Adapter calling Convex functions
```

---

## Schema Mapping: Drizzle to Convex

### Users Table

**Drizzle (Current)**:
```typescript
pgTable('users', {
  id: text('id').primaryKey(),
  provider: text('provider', { enum: ['github', 'vercel'] }).notNull(),
  externalId: text('external_id').notNull(),
  accessToken: text('access_token').notNull(),
  refreshToken: text('refresh_token'),
  scope: text('scope'),
  username: text('username').notNull(),
  email: text('email'),
  name: text('name'),
  avatarUrl: text('avatar_url'),
  siteAdmin: boolean('site_admin').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow().notNull(),
})
```

**Convex (Target)**:
```typescript
defineTable({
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
  createdAt: v.number(), // Unix timestamp
  updatedAt: v.number(),
  lastLoginAt: v.number(),
})
.index("by_provider_externalId", ["provider", "externalId"])
```

**Key Differences**:
- Convex auto-generates `_id` (replaces custom `id`)
- Timestamps become Unix numbers
- `optional()` replaces nullable
- Indexes declared explicitly

### Accounts Table

**Convex (Target)**:
```typescript
defineTable({
  userId: v.id("users"), // Reference to users table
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
.index("by_provider_externalUserId", ["provider", "externalUserId"])
```

### Keys Table

**Convex (Target)**:
```typescript
defineTable({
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
})
.index("by_userId_provider", ["userId", "provider"])
```

### Claude Subscriptions Table

**Convex (Target)**:
```typescript
defineTable({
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
})
.index("by_userId", ["userId"])
```

### Administrators Table

**Convex (Target)**:
```typescript
defineTable({
  username: v.string(),
  createdAt: v.number(),
})
.index("by_username", ["username"])
```

---

## Integration Test Strategy: Local Convex

### Requirement
"MUST use local convex db. No mocking allowed."

### Approach: Convex Local Backend

Convex provides `convex dev --once` for local development and testing.

**Test Infrastructure**:
```typescript
// test/setup.ts
import { ConvexTestingHelper } from "convex/testing";

export async function setupTestConvex() {
  const t = new ConvexTestingHelper();
  await t.mutation(api.testing.reset); // Clear test data
  return t;
}
```

**Test Pattern**:
```typescript
// test/users.integration.test.ts
import { setupTestConvex } from "./setup";
import { api } from "../convex/_generated/api";

describe("Users Integration", () => {
  let t: ConvexTestingHelper;

  beforeEach(async () => {
    t = await setupTestConvex();
  });

  test("upsertUser creates new user", async () => {
    const userId = await t.mutation(api.users.upsert, {
      provider: "github",
      externalId: "12345",
      accessToken: "token",
      username: "testuser",
      siteAdmin: false,
    });

    const user = await t.query(api.users.getById, { id: userId });

    expect(user?.username).toBe("testuser"); // Primitive assertion
  });
});
```

### Local Convex Setup

```bash
# package.json scripts
"convex:dev": "convex dev",
"convex:test": "convex dev --once && vitest run",
"test:integration": "npm run convex:test"
```

---

## Migration Steps (High-Level)

1. **Add Convex dependencies**
2. **Create Convex schema** (5 tables)
3. **Create Convex functions** (mutations/queries per table)
4. **Create Convex client adapter** (replaces Drizzle client)
5. **Update application layer** (swap imports)
6. **Create integration tests** (local Convex)
7. **Remove Drizzle/Postgres dependencies**

---

## Risk Analysis

| Risk | Impact | Mitigation |
|------|--------|------------|
| ID format change (`text` -> `v.id()`) | HIGH | Adapter layer translates IDs |
| Timestamp format (`Date` -> `number`) | MEDIUM | Conversion functions |
| No CASCADE deletes | HIGH | Manual deletion in mutations |
| Query syntax differences | MEDIUM | Rewrite queries as Convex functions |
| Local Convex flakiness | LOW | CI retry logic |

---

## Context Budget Estimate

This is a DECOMPOSITION task. Sub-task budgets:

| Sub-Task | Files to Read | New Code | Test Code |
|----------|---------------|----------|-----------|
| Convex schema | 1 | ~100 lines | 0 |
| User functions | 2 | ~80 lines | ~50 lines |
| Account functions | 2 | ~60 lines | ~40 lines |
| Keys functions | 2 | ~50 lines | ~30 lines |
| Subscriptions functions | 2 | ~70 lines | ~40 lines |
| Admin functions | 2 | ~30 lines | ~20 lines |
| Client adapter | 2 | ~40 lines | 0 |
| Integration test setup | 1 | ~30 lines | ~20 lines |

**Total Estimated**: ~460 lines new code, ~200 lines test code

---

## Decomposition Required

This spec identifies the task is TOO BIG. See `architects_digest.md` for sub-task breakdown.
