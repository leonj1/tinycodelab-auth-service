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
