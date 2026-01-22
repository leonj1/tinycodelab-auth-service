---
executor: bdd
source_feature: ./tests/bdd/convex-schema.feature
---

<objective>
Implement the Convex Schema Migration feature as defined by the BDD scenarios below.
The implementation must make all Gherkin scenarios pass.
</objective>

<gherkin>
Feature: Convex Schema Migration
  As a system administrator
  I want the database schema migrated from PostgreSQL to Convex
  So that the application uses Convex as its data store

  Background:
    Given a local Convex database is running
    And the schema has been deployed

  Scenario: Schema contains all required tables
    When I inspect the schema definition
    Then the following tables exist:
      | table               |
      | users               |
      | accounts            |
      | keys                |
      | claudeSubscriptions |
      | administrators      |

  Scenario: Users table has correct structure
    When I inspect the users table schema
    Then the users table has field "provider" as a union of "github" or "vercel"
    And the users table has field "externalId" as a string
    And the users table has field "accessToken" as a string
    And the users table has optional field "refreshToken"
    And the users table has optional field "scope"
    And the users table has field "username" as a string
    And the users table has optional field "email"
    And the users table has optional field "name"
    And the users table has optional field "avatarUrl"
    And the users table has field "siteAdmin" as a boolean
    And the users table has field "createdAt" as a timestamp
    And the users table has field "updatedAt" as a timestamp
    And the users table has field "lastLoginAt" as a timestamp
    And the users table has an index on "provider" and "externalId"

  Scenario: Accounts table has correct structure with user reference
    When I inspect the accounts table schema
    Then the accounts table has field "userId" referencing the users table
    And the accounts table has field "provider" as "github"
    And the accounts table has field "externalUserId" as a string
    And the accounts table has field "accessToken" as a string
    And the accounts table has optional field "refreshToken"
    And the accounts table has optional field "expiresAt"
    And the accounts table has optional field "scope"
    And the accounts table has field "username" as a string
    And the accounts table has an index on "userId" and "provider"
    And the accounts table has an index on "provider" and "externalUserId"

  Scenario: Keys table has correct structure with user reference
    When I inspect the keys table schema
    Then the keys table has field "userId" referencing the users table
    And the keys table has field "provider" as one of the supported AI providers
    And the keys table has field "value" as a string
    And the keys table has an index on "userId" and "provider"

  Scenario: Claude Subscriptions table has correct structure
    When I inspect the claudeSubscriptions table schema
    Then the claudeSubscriptions table has field "userId" referencing the users table
    And the claudeSubscriptions table has field "accessToken" as a string
    And the claudeSubscriptions table has optional field "refreshToken"
    And the claudeSubscriptions table has optional field "expiresAt"
    And the claudeSubscriptions table has optional field "planType"
    And the claudeSubscriptions table has field "authType" as a union of "subscription" or "api_key"
    And the claudeSubscriptions table has optional field "scopes" as an array
    And the claudeSubscriptions table has optional field "email"
    And the claudeSubscriptions table has optional field "organizationId"
    And the claudeSubscriptions table has optional field "organizationName"
    And the claudeSubscriptions table has field "tokenType" as "oauth"
    And the claudeSubscriptions table has an index on "userId"

  Scenario: Administrators table has correct structure
    When I inspect the administrators table schema
    Then the administrators table has field "username" as a string
    And the administrators table has field "createdAt" as a timestamp
    And the administrators table has an index on "username"
</gherkin>

<requirements>
Based on the Gherkin scenarios, implement:

1. **Convex Project Initialization**
   - Add `convex` package to package.json
   - Create `convex.json` configuration file
   - Create `convex/` folder structure

2. **Users Table Definition**
   - provider: union of "github" | "vercel"
   - externalId: string (required)
   - accessToken: string (required)
   - refreshToken: optional string
   - scope: optional string
   - username: string (required)
   - email: optional string
   - name: optional string
   - avatarUrl: optional string
   - siteAdmin: boolean (required)
   - createdAt: number (timestamp)
   - updatedAt: number (timestamp)
   - lastLoginAt: number (timestamp)
   - Index: by_provider_externalId on ["provider", "externalId"]

3. **Accounts Table Definition**
   - userId: v.id("users") reference
   - provider: literal "github"
   - externalUserId: string (required)
   - accessToken: string (required)
   - refreshToken: optional string
   - expiresAt: optional number (timestamp)
   - scope: optional string
   - username: string (required)
   - createdAt: number (timestamp)
   - updatedAt: number (timestamp)
   - Index: by_userId_provider on ["userId", "provider"]
   - Index: by_provider_externalUserId on ["provider", "externalUserId"]

4. **Keys Table Definition**
   - userId: v.id("users") reference
   - provider: union of 8 AI providers (anthropic, openai, cursor, gemini, aigateway, factoryai, opencode, zai)
   - value: string (required)
   - createdAt: number (timestamp)
   - updatedAt: number (timestamp)
   - Index: by_userId_provider on ["userId", "provider"]

5. **Claude Subscriptions Table Definition**
   - userId: v.id("users") reference
   - accessToken: string (required)
   - refreshToken: optional string
   - expiresAt: optional number (timestamp)
   - planType: optional string
   - authType: union of "subscription" | "api_key"
   - scopes: optional array of strings
   - email: optional string
   - organizationId: optional string
   - organizationName: optional string
   - tokenType: literal "oauth"
   - createdAt: number (timestamp)
   - updatedAt: number (timestamp)
   - Index: by_userId on ["userId"]

6. **Administrators Table Definition**
   - username: string (required)
   - createdAt: number (timestamp)
   - Index: by_username on ["username"]

</requirements>

<context>
BDD Specification: specs/BDD-SPEC-convex-migration.md
Gap Analysis: specs/GAP-ANALYSIS.md
Draft Spec: specs/DRAFT-convex-schema-setup.md

Reuse Opportunities (from gap analysis):
- Existing `src/lib/db/schema.ts` has field definitions to translate
- Field mappings: text->v.string(), boolean->v.boolean(), timestamp->v.number()
- Provider enums are already defined in Drizzle schema

New Components Needed:
- `convex/` folder
- `convex.json` configuration
- `convex/schema.ts` with all 5 tables
</context>

<implementation>
Follow TDD approach:
1. Tests will be created from Gherkin scenarios
2. Implement code to make tests pass
3. Ensure all scenarios are green

Architecture Guidelines:
- Follow strict-architecture rules (500 lines max, interfaces, no env vars in functions)
- Use existing patterns from codebase
- Maintain consistency with project structure

File Structure:
```
convex/
  schema.ts       # All 5 table definitions (~100 lines)
convex.json       # Convex configuration
package.json      # Add convex dependency
```

Schema Pattern:
```typescript
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    // fields...
  }).index("by_provider_externalId", ["provider", "externalId"]),
  // other tables...
});
```
</implementation>

<verification>
All Gherkin scenarios must pass:
- [ ] Scenario: Schema contains all required tables
- [ ] Scenario: Users table has correct structure
- [ ] Scenario: Accounts table has correct structure with user reference
- [ ] Scenario: Keys table has correct structure with user reference
- [ ] Scenario: Claude Subscriptions table has correct structure
- [ ] Scenario: Administrators table has correct structure
</verification>

<success_criteria>
- All 6 Gherkin scenarios pass
- Schema exports 5 tables: users, accounts, keys, claudeSubscriptions, administrators
- All indexes created for query performance
- User references enforced via v.id("users")
- Code follows project coding standards
- Tests provide complete coverage of scenarios
</success_criteria>
