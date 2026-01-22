# BDD Specification: PostgreSQL to Convex Migration

## Overview

Replace PostgreSQL/Drizzle database with Convex database. All integration tests MUST use local Convex db - no mocking allowed.

## User Stories

- As a developer, I want the database migrated from PostgreSQL to Convex so the application uses Convex as its data store
- As a developer, I want CRUD operations for all 5 tables so data can be managed
- As a developer, I want data integrity enforced so the database remains consistent
- As a developer, I want integration tests against real local Convex so tests are reliable

## Feature Files

| Feature File | Scenarios | Coverage |
|--------------|-----------|----------|
| convex-schema.feature | 6 | Schema structure, indexes |
| users-crud.feature | 13 | Create, read, update, delete, upsert |
| accounts-crud.feature | 11 | CRUD, user linking, cascade delete |
| keys-crud.feature | 14 | CRUD for 8 AI providers |
| claude-subscriptions-crud.feature | 16 | CRUD, auth types, org info |
| administrators-crud.feature | 10 | CRUD, username checks |
| data-integrity.feature | 17 | Referential integrity, uniqueness, timestamps |
| integration-local-convex.feature | 13 | E2E flows, indexes, transactions |

**Total: 100 scenarios**

---

## Scenarios Summary

### convex-schema.feature (6 scenarios)

1. Schema contains all required tables (users, accounts, keys, claudeSubscriptions, administrators)
2. Users table has correct structure
3. Accounts table has correct structure with user reference
4. Keys table has correct structure with user reference
5. Claude Subscriptions table has correct structure
6. Administrators table has correct structure

### users-crud.feature (13 scenarios)

**Create:**
1. Create a new GitHub user
2. Create a new Vercel user
3. Create a user with all optional fields

**Read:**
4. Find user by identifier
5. Find user by provider and external ID
6. Find user returns nothing for non-existent user

**Update:**
7. Update user tokens on login
8. Update user profile information

**Upsert:**
9. Upsert creates new user when not exists
10. Upsert updates existing user when already exists

**Delete:**
11. Delete user by identifier

**Edge Cases:**
12. Cannot create duplicate user with same provider and external ID
13. Query with empty results returns empty list

### accounts-crud.feature (11 scenarios)

**Create:**
1. Link a GitHub account to a user
2. Link account with optional fields

**Read:**
3. Find account by user and provider
4. Find user by connected GitHub account
5. Find accounts returns empty when user has no linked accounts

**Update:**
6. Update account tokens
7. Update account expiration

**Delete:**
8. Unlink account from user
9. Deleting user removes all linked accounts

**Edge Cases:**
10. Cannot link duplicate account with same user and provider
11. Cannot link account to non-existent user

### keys-crud.feature (14 scenarios)

**Create:**
1. Store an Anthropic API key for a user
2. Store an OpenAI API key for a user
3. Store keys for multiple providers
4. Store API key for each supported provider (8 providers in scenario outline)

**Read:**
5. Retrieve API key by user and provider
6. Retrieve all API keys for a user
7. Retrieve key returns nothing for non-existent provider

**Update:**
8. Update an existing API key value
9. Upsert creates key if not exists
10. Upsert updates key if exists

**Delete:**
11. Delete API key by user and provider
12. Deleting user removes all their API keys

**Edge Cases:**
13. Cannot store duplicate key for same user and provider
14. Cannot store key for non-existent user

### claude-subscriptions-crud.feature (16 scenarios)

**Create:**
1. Create a Claude subscription for a user
2. Create subscription with API key auth type
3. Create subscription with all optional fields
4. Create subscription with expiration

**Read:**
5. Retrieve subscription by user
6. Retrieve subscription returns nothing for user without subscription

**Update:**
7. Update subscription tokens
8. Update subscription refresh token
9. Update subscription plan type
10. Update subscription organization info
11. Update subscription expiration

**Delete:**
12. Delete subscription by user
13. Deleting user removes their Claude subscription

**Edge Cases:**
14. User can have only one Claude subscription
15. Cannot create subscription for non-existent user
16. Expired subscription is still retrievable

### administrators-crud.feature (10 scenarios)

**Create:**
1. Create an administrator

**Read:**
2. Find administrator by username
3. Check if username is administrator - positive case
4. Check if username is administrator - negative case
5. List all administrators
6. Find administrator returns nothing for non-existent username

**Delete:**
7. Remove administrator by username
8. Remove administrator that does not exist succeeds silently

**Edge Cases:**
9. Cannot create duplicate administrator with same username
10. Administrator username lookup is case-sensitive

### data-integrity.feature (17 scenarios)

**Referential Integrity:**
1. Account references valid user
2. Key references valid user
3. Claude subscription references valid user

**Cascade Delete:**
4. Deleting user cascades to accounts
5. Deleting user cascades to keys
6. Deleting user cascades to Claude subscription
7. Deleting user cascades to all related data

**Uniqueness Constraints:**
8. Unique constraint on user provider and external ID
9. Same external ID allowed for different providers
10. Unique constraint on account user and provider
11. Unique constraint on key user and provider
12. Same provider key allowed for different users
13. Unique constraint on administrator username

**Timestamp Integrity:**
14. Created timestamp is immutable
15. Updated timestamp changes on modification

**Data Type Consistency:**
16. Timestamps are stored as numbers
17. Optional fields can be null or undefined

### integration-local-convex.feature (13 scenarios)

**Test Infrastructure:**
1. Local Convex backend is accessible
2. Schema is deployed to local backend
3. Test data can be cleared between tests

**End-to-End Flows:**
4. Complete user registration flow
5. User login updates existing record
6. User with multiple linked accounts
7. User with multiple API keys

**Query Performance:**
8. Index is used for user lookup by provider and external ID
9. Index is used for account lookup by user

**Transactions:**
10. Failed operation does not leave partial data

**Real Database Behavior:**
11. Concurrent upserts do not create duplicates
12. Large text fields are stored correctly
13. Array fields are stored and retrieved correctly

---

## Acceptance Criteria

### Schema Requirements
- [ ] 5 tables defined: users, accounts, keys, claudeSubscriptions, administrators
- [ ] All indexes created for query performance
- [ ] User references enforced via v.id("users")

### CRUD Operations
- [ ] Create, read, update, delete for all 5 tables
- [ ] Upsert operations for users, accounts, keys
- [ ] Cascade delete from users to related tables

### Data Integrity
- [ ] Unique constraint: user (provider, externalId)
- [ ] Unique constraint: account (userId, provider)
- [ ] Unique constraint: key (userId, provider)
- [ ] Unique constraint: administrator (username)
- [ ] Referential integrity enforced

### Integration Testing
- [ ] Local Convex backend used (no mocking)
- [ ] Test data isolation between tests
- [ ] Index queries verified

---

## Supported Providers

### User Providers
- github
- vercel

### API Key Providers
- anthropic
- openai
- cursor
- gemini
- aigateway
- factoryai
- opencode
- zai

### Claude Subscription Auth Types
- subscription
- api_key

---

## Ready For

**Next Agent**: gherkin-to-test

These scenarios serve as executable specifications for:
1. Convex schema validation
2. Convex function implementation
3. Integration test creation
