# Gap Analysis: Convex Migration

## Sub-task 1.1: Convex Schema Setup

### Existing Code to Reuse

| File | Reuse Opportunity |
|------|-------------------|
| `src/lib/db/schema.ts` | Field definitions, types, validators - translate to Convex equivalents |

### Field Mappings (Drizzle -> Convex)

| Drizzle | Convex |
|---------|--------|
| `text()` | `v.string()` |
| `boolean()` | `v.boolean()` |
| `timestamp()` | `v.number()` (epoch ms) |
| `jsonb()` | `v.array()` or `v.object()` |
| `.optional()` | `v.optional()` |
| `enum: [...]` | `v.union(v.literal(...), ...)` |
| `.references()` | `v.id("table")` |

### Tables to Create (5 total)

1. **users** - 13 fields, 1 index
2. **accounts** - 10 fields, 2 indexes
3. **keys** - 5 fields, 1 index
4. **claudeSubscriptions** - 13 fields, 1 index
5. **administrators** - 2 fields, 1 index

### New Components Needed

| Component | Purpose |
|-----------|---------|
| `convex/` folder | Convex project structure |
| `convex.json` | Convex configuration |
| `convex/schema.ts` | Schema definition with all 5 tables |

### Refactor Decision: GO

No refactoring needed. Convex is additive - new `convex/` folder.

---

## Sub-task 1.2: Users CRUD Operations

### Existing Code to Reuse

| File | Reuse Opportunity |
|------|-------------------|
| `src/lib/db/users.ts` | Function logic patterns - translate to Convex mutations/queries |

### Drizzle to Convex Function Mapping

| Drizzle Function | Convex Equivalent | Type |
|------------------|-------------------|------|
| `upsertUser()` | `users.upsert` | mutation |
| `getUserById()` | `users.getById` | query |
| `getUserByExternalId()` | `users.getByExternalId` | query |
| `getUserByGitHubConnection()` | `users.getByGitHubConnection` | query |
| `isAdministrator()` | `users.isAdmin` | query |
| (new) | `users.create` | mutation |
| (new) | `users.update` | mutation |
| (new) | `users.updateTokens` | mutation |
| (new) | `users.remove` | mutation |
| (new) | `users.list` | query |

### Key Logic to Preserve

1. **upsertUser() flow** (102 lines in Drizzle):
   - Check provider+externalId for existing user
   - Check accounts table for GitHub linked account
   - Create new user if neither found

2. **getUserByGitHubConnection()** - JOIN pattern:
   - Query accounts by provider=github + externalUserId
   - Return linked user

3. **isAdministrator()** - Query by username, return siteAdmin flag

### New Components Needed

| Component | Purpose |
|-----------|---------|
| `convex/users.ts` | All mutations and queries (~180 lines) |

### Refactor Decision: GO

No refactoring needed. Convex users.ts is net-new alongside Drizzle code.

---

## Summary

- **Sub-task 1.1**: convex/schema.ts (~100 lines) - Ready
- **Sub-task 1.2**: convex/users.ts (~180 lines) - Ready
- **Total new code**: ~280 lines
- **Refactoring**: None required
- **Status**: Ready for implementation
