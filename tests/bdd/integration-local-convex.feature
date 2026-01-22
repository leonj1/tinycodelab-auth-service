Feature: Local Convex Integration Tests
  As a developer
  I want integration tests to run against a local Convex database
  So that tests are reliable and do not require mocking

  Background:
    Given a local Convex backend is running
    And test data has been cleared

  # Test infrastructure scenarios
  Scenario: Local Convex backend is accessible
    When I connect to the local Convex backend
    Then the connection is established successfully

  Scenario: Schema is deployed to local backend
    When I check the deployed schema
    Then all 5 tables are available

  Scenario: Test data can be cleared between tests
    Given test data exists in the database
    When I clear all test data
    Then the database is empty

  # End-to-end user flow scenarios
  Scenario: Complete user registration flow
    When a new GitHub user authenticates with external ID "e2e_github_1"
    Then a user is created with provider "github"
    And a GitHub account is linked automatically
    And the user can store API keys
    And the user can create a Claude subscription

  Scenario: User login updates existing record
    Given a user exists from previous authentication
    When the same user authenticates again with updated token
    Then the user token is updated
    And the lastLoginAt timestamp is refreshed
    And no duplicate user is created

  Scenario: User with multiple linked accounts
    Given a user exists with provider "github" and external ID "multi_acc_user"
    When the user links additional GitHub accounts
    Then all accounts are retrievable for the user
    And deleting the user removes all linked accounts

  Scenario: User with multiple API keys
    Given a user exists with username "multikey"
    When the user stores keys for anthropic, openai, and cursor
    Then all 3 keys are retrievable
    And each key has the correct provider
    And deleting the user removes all keys

  # Query performance scenarios
  Scenario: Index is used for user lookup by provider and external ID
    Given 100 users exist in the database
    When I search for a user by provider "github" and external ID "perf_test_50"
    Then the result is returned promptly

  Scenario: Index is used for account lookup by user
    Given a user exists with 10 linked accounts
    When I retrieve all accounts for the user
    Then all 10 accounts are returned promptly

  # Transaction scenarios
  Scenario: Failed operation does not leave partial data
    Given no user exists with external ID "txn_test"
    When I attempt an operation that fails midway
    Then no partial data remains in the database

  # Real database behavior scenarios
  Scenario: Concurrent upserts do not create duplicates
    When multiple upserts for the same user occur simultaneously
    Then only one user record exists
    And the final state reflects the last update

  Scenario: Large text fields are stored correctly
    When I create a user with a very long scope string
    Then the scope is stored and retrieved correctly

  Scenario: Array fields are stored and retrieved correctly
    When I create a Claude subscription with multiple scopes
    Then all scopes are preserved in the array
    And the array order is maintained
