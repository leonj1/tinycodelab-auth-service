# DRAFT: Convex Project Setup + Schema Definition

> Status: DRAFT
> Created: 2026-01-22
> Parent Task: 1. PostgreSQL to Convex Database Migration
> Sub-Task: 1.1

## Root Request Traceability
**Root**: "Replace postgres db dependency with convex database..."
**This sub-task traces to**: "convex database" - defines schema foundation

## Scope Assessment

**Stopping Criteria Check**: Can I write `assert(primitive, functionUnderTest())`?
- YES: `assert("users", Object.keys(schema.tables)[0])`
- YES: `assert(true, schema.tables.users.validator.fields.username !== undefined)`

**Verdict**: Leaf node. Proceed to implementation.

---

## Interfaces Needed

### IConvexSchema
```typescript
// convex/schema.ts
interface IConvexSchema {
  tables: {
    users: TableDefinition;
    accounts: TableDefinition;
    keys: TableDefinition;
    claudeSubscriptions: TableDefinition;
    administrators: TableDefinition;
  };
}
```

---

## Data Models

### Users Table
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
  createdAt: v.number(),
  updatedAt: v.number(),
  lastLoginAt: v.number(),
})
.index("by_provider_externalId", ["provider", "externalId"])
```

### Accounts Table
```typescript
defineTable({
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
.index("by_provider_externalUserId", ["provider", "externalUserId"])
```

### Keys Table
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
```typescript
defineTable({
  username: v.string(),
  createdAt: v.number(),
})
.index("by_username", ["username"])
```

---

## Logic Flow

```
1. npm install convex
2. npx convex init (creates convex/ folder)
3. Create convex/schema.ts with 5 tables
4. Run npx convex dev --once to validate schema
```

---

## Files to Create

| File | Purpose | Lines |
|------|---------|-------|
| `convex/schema.ts` | All 5 table definitions | ~100 |

**Total**: 1 file, ~100 lines

---

## Acceptance Scenarios (6)

```gherkin
Feature: Convex Schema Definition

  Scenario: Schema exports 5 tables
    Given convex/schema.ts exists
    When I import the schema
    Then Object.keys(schema.tables).length equals 5

  Scenario: Users table has required fields
    Given convex/schema.ts exists
    When I inspect users table
    Then it has fields: provider, externalId, accessToken, username, siteAdmin, createdAt, updatedAt, lastLoginAt

  Scenario: Accounts table references users
    Given convex/schema.ts exists
    When I inspect accounts table
    Then userId field type is v.id("users")

  Scenario: Keys table has provider enum
    Given convex/schema.ts exists
    When I inspect keys table
    Then provider field allows: anthropic, openai, cursor, gemini, aigateway, factoryai, opencode, zai

  Scenario: ClaudeSubscriptions has authType union
    Given convex/schema.ts exists
    When I inspect claudeSubscriptions table
    Then authType allows: subscription, api_key

  Scenario: Administrators has unique username index
    Given convex/schema.ts exists
    When I inspect administrators table
    Then index "by_username" exists on ["username"]
```

---

## Context Budget

- Files to read: 1 (~100 lines - existing Drizzle schema for reference)
- New code to write: ~100 lines
- Test code to write: ~30 lines
- Estimated context usage: ~15%

---

## Dependencies

- `convex` npm package
- No other sub-tasks required first
