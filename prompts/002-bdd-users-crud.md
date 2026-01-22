---
executor: bdd
source_feature: ./tests/bdd/users-crud.feature
---

<objective>
Implement the User CRUD Operations feature as defined by the BDD scenarios below.
The implementation must make all 17 Gherkin scenarios pass.
</objective>

<gherkin>
Feature: User CRUD Operations
  As the authentication service
  I want to create, read, update, and delete users
  So that user data is properly managed in Convex

  Background:
    Given a local Convex database is running
    And the database is empty

  # CREATE scenarios
  Scenario: Create a new GitHub user
    When I create a user with:
      | provider    | github         |
      | externalId  | 12345          |
      | accessToken | ghp_token123   |
      | username    | octocat        |
      | siteAdmin   | false          |
    Then the user is created successfully
    And the user has a system-generated identifier
    And the user has createdAt timestamp set
    And the user has updatedAt timestamp set
    And the user has lastLoginAt timestamp set

  Scenario: Create a new Vercel user
    When I create a user with:
      | provider    | vercel         |
      | externalId  | vcel_67890     |
      | accessToken | bearer_token   |
      | username    | verceluser     |
      | siteAdmin   | false          |
    Then the user is created successfully
    And the user provider is "vercel"

  Scenario: Create a user with all optional fields
    When I create a user with:
      | provider     | github                     |
      | externalId   | 11111                      |
      | accessToken  | ghp_full                   |
      | refreshToken | ghp_refresh                |
      | scope        | read:user,repo             |
      | username     | fulluser                   |
      | email        | full@example.com           |
      | name         | Full User                  |
      | avatarUrl    | https://example.com/av.png |
      | siteAdmin    | true                       |
    Then the user is created successfully
    And the user email is "full@example.com"
    And the user name is "Full User"
    And the user avatarUrl is "https://example.com/av.png"
    And the user is a site admin

  # READ scenarios
  Scenario: Find user by identifier
    Given a user exists with username "findme"
    When I retrieve the user by their identifier
    Then I receive the user with username "findme"

  Scenario: Find user by provider and external ID
    Given a user exists with provider "github" and external ID "99999"
    When I search for a user with provider "github" and external ID "99999"
    Then I receive the matching user

  Scenario: Find user by provider and external ID returns nothing for non-existent user
    When I search for a user with provider "github" and external ID "nonexistent"
    Then no user is returned

  # UPDATE scenarios
  Scenario: Update user tokens on login
    Given a user exists with username "loginuser"
    When I update the user with new access token "new_token_abc"
    Then the user accessToken is "new_token_abc"
    And the user updatedAt timestamp is updated
    And the user lastLoginAt timestamp is updated

  Scenario: Update user profile information
    Given a user exists with username "profileuser"
    When I update the user profile with:
      | email     | newemail@example.com |
      | name      | New Name             |
      | avatarUrl | https://new.com/a.png |
    Then the user email is "newemail@example.com"
    And the user name is "New Name"
    And the user avatarUrl is "https://new.com/a.png"

  # UPSERT scenarios
  Scenario: Upsert creates new user when not exists
    When I upsert a user with provider "github" and external ID "new_ext_id" and username "newupsert"
    Then a user exists with provider "github" and external ID "new_ext_id"
    And the user username is "newupsert"

  Scenario: Upsert updates existing user when already exists
    Given a user exists with provider "github" and external ID "existing_ext" and username "oldname"
    When I upsert a user with provider "github" and external ID "existing_ext" and username "updatedname"
    Then exactly one user exists with provider "github" and external ID "existing_ext"
    And the user username is "updatedname"
    And the user lastLoginAt timestamp is updated

  # DELETE scenarios
  Scenario: Delete user by identifier
    Given a user exists with username "deleteme"
    When I delete the user by their identifier
    Then the user no longer exists

  # Edge cases
  Scenario: Cannot create duplicate user with same provider and external ID
    Given a user exists with provider "github" and external ID "dupe123"
    When I attempt to create another user with provider "github" and external ID "dupe123"
    Then the creation fails with a uniqueness error

  Scenario: Query with empty results returns empty list
    When I list all users
    Then I receive an empty list

  # READ - GitHub connection lookup
  Scenario: Find user by GitHub account connection
    Given a user exists with username "primaryuser"
    And a GitHub account is linked to that user with external ID "gh_linked_123"
    When I search for a user by GitHub connection with external ID "gh_linked_123"
    Then I receive the user with username "primaryuser"

  Scenario: Find user by GitHub connection returns nothing when not linked
    Given a user exists with username "noconnection"
    When I search for a user by GitHub connection with external ID "nonexistent_gh"
    Then no user is returned

  # Administrator check
  Scenario: Check if user is administrator by username - positive case
    Given a user exists with username "adminuser" and siteAdmin true
    When I check if username "adminuser" is administrator
    Then the result is true

  Scenario: Check if user is administrator by username - negative case
    Given a user exists with username "normaluser" and siteAdmin false
    When I check if username "normaluser" is administrator
    Then the result is false
</gherkin>

<requirements>
Based on the Gherkin scenarios, implement:

1. **Mutations (convex/users.ts)**
   - `users.create` - Insert new user, fail if provider+externalId exists
   - `users.update` - Update existing user profile by ID
   - `users.updateTokens` - Update tokens and lastLoginAt on login
   - `users.upsert` - Find by provider+externalId or create (checks accounts for GitHub linking)
   - `users.remove` - Delete user by ID

2. **Queries (convex/users.ts)**
   - `users.getById` - Fetch user by Convex ID
   - `users.getByExternalId` - Fetch by provider + externalId
   - `users.getByGitHubConnection` - Fetch via accounts table join
   - `users.isAdmin` - Check siteAdmin flag by username
   - `users.list` - Return all users (for testing/admin)

Edge Cases to Handle:
- Duplicate provider+externalId prevention with ConvexError
- GitHub account linking check before creating new user
- Null returns for non-existent lookups
- Empty list return when no users exist
- Timestamp auto-updates on mutations
</requirements>

<context>
BDD Specification: specs/BDD-SPEC-convex-migration.md
Draft Spec: specs/DRAFT-convex-users-crud.md
Gap Analysis: specs/GAP-ANALYSIS.md

Reuse Opportunities (from existing Drizzle code):
- `src/lib/db/users.ts` - Reference implementation patterns:
  - `upsertUser()` logic for find-or-create + GitHub linking
  - `getUserById()` pattern
  - `getUserByExternalId()` pattern
  - `getUserByGitHubConnection()` join pattern
  - `isAdministrator()` pattern

New Components Needed:
- `convex/users.ts` with all mutations and queries (~180 lines)

Dependencies:
- Sub-task 1.1 (Convex schema) must be complete
- `convex/schema.ts` must have users table with by_provider_externalId index
- Accounts table needed for getByGitHubConnection query
</context>

<implementation>
Follow TDD approach:
1. Tests will be created from Gherkin scenarios
2. Implement code to make tests pass
3. Ensure all scenarios are green

Architecture Guidelines:
- Follow strict-architecture rules (500 lines max, interfaces, no env vars in functions)
- Use existing patterns from `src/lib/db/users.ts` as reference
- Maintain consistency with Convex conventions

File Structure:
```
convex/
  users.ts        # All user mutations + queries (~180 lines)
```

Mutation Pattern:
```typescript
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";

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
    // 1. Check uniqueness via by_provider_externalId index
    // 2. Insert with timestamps (createdAt, updatedAt, lastLoginAt)
    // 3. Return Id<"users">
  },
});
```

Query Pattern:
```typescript
export const getById = query({
  args: { id: v.id("users") },
  returns: v.union(/* user validator */, v.null()),
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});
```

Upsert Logic (most complex - from existing Drizzle code):
```
1. Query users by provider+externalId index
2. If exists: update tokens + profile, return existing ID
3. If provider=github: check accounts table for linked account
4. If linked account found: update that user, return their ID
5. Otherwise: insert new user, return new ID
```

Error Handling:
```typescript
import { ConvexError } from "convex/values";

// For duplicate detection
if (existing) {
  throw new ConvexError({
    code: "DUPLICATE_USER",
    message: `User with provider ${args.provider} and externalId ${args.externalId} already exists`,
  });
}
```
</implementation>

<verification>
All Gherkin scenarios must pass:
- [ ] Scenario: Create a new GitHub user
- [ ] Scenario: Create a new Vercel user
- [ ] Scenario: Create a user with all optional fields
- [ ] Scenario: Find user by identifier
- [ ] Scenario: Find user by provider and external ID
- [ ] Scenario: Find user by provider and external ID returns nothing for non-existent user
- [ ] Scenario: Update user tokens on login
- [ ] Scenario: Update user profile information
- [ ] Scenario: Upsert creates new user when not exists
- [ ] Scenario: Upsert updates existing user when already exists
- [ ] Scenario: Delete user by identifier
- [ ] Scenario: Cannot create duplicate user with same provider and external ID
- [ ] Scenario: Query with empty results returns empty list
- [ ] Scenario: Find user by GitHub account connection
- [ ] Scenario: Find user by GitHub connection returns nothing when not linked
- [ ] Scenario: Check if user is administrator by username - positive case
- [ ] Scenario: Check if user is administrator by username - negative case
</verification>

<success_criteria>
- All 17 Gherkin scenarios pass
- Mutations: create, update, updateTokens, upsert, remove all implemented
- Queries: getById, getByExternalId, getByGitHubConnection, isAdmin, list all implemented
- ConvexError thrown for duplicate provider+externalId
- GitHub account linking check in upsert (via accounts table)
- Timestamps auto-managed (createdAt, updatedAt, lastLoginAt)
- Code follows project coding standards
- Tests provide complete coverage of scenarios
</success_criteria>
