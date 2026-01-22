Feature: Claude Subscriptions CRUD Operations
  As the authentication service
  I want to manage Claude subscription data for users
  So that users can access Claude services with their subscription credentials

  Background:
    Given a local Convex database is running
    And the database is empty
    And a user exists with username "subscriber"

  # CREATE scenarios
  Scenario: Create a Claude subscription for a user
    When I create a Claude subscription for the user with:
      | accessToken | claude_access_token |
      | authType    | subscription        |
      | tokenType   | oauth               |
    Then the subscription is created successfully
    And the subscription has a system-generated identifier
    And the subscription is linked to the user
    And the subscription authType is "subscription"
    And the subscription tokenType is "oauth"

  Scenario: Create subscription with API key auth type
    When I create a Claude subscription for the user with:
      | accessToken | api_key_token |
      | authType    | api_key       |
      | tokenType   | oauth         |
    Then the subscription is created successfully
    And the subscription authType is "api_key"

  Scenario: Create subscription with all optional fields
    When I create a Claude subscription for the user with:
      | accessToken      | full_access_token  |
      | refreshToken     | full_refresh_token |
      | planType         | pro                |
      | authType         | subscription       |
      | scopes           | read,write         |
      | email            | claude@example.com |
      | organizationId   | org_123            |
      | organizationName | My Org             |
      | tokenType        | oauth              |
    Then the subscription is created successfully
    And the subscription refreshToken is "full_refresh_token"
    And the subscription planType is "pro"
    And the subscription scopes include "read" and "write"
    And the subscription email is "claude@example.com"
    And the subscription organizationId is "org_123"
    And the subscription organizationName is "My Org"

  Scenario: Create subscription with expiration
    When I create a Claude subscription for the user with expiration in the future
    Then the subscription is created successfully
    And the subscription expiresAt is set

  # READ scenarios
  Scenario: Retrieve subscription by user
    Given the user has a Claude subscription
    When I retrieve the Claude subscription for the user
    Then I receive the subscription

  Scenario: Retrieve subscription returns nothing for user without subscription
    Given a new user exists with username "nosubscription"
    When I retrieve the Claude subscription for user "nosubscription"
    Then no subscription is returned

  # UPDATE scenarios
  Scenario: Update subscription tokens
    Given the user has a Claude subscription with access token "old_token"
    When I update the subscription with new access token "refreshed_token"
    Then the subscription accessToken is "refreshed_token"
    And the subscription updatedAt timestamp is updated

  Scenario: Update subscription refresh token
    Given the user has a Claude subscription
    When I update the subscription with refresh token "new_refresh"
    Then the subscription refreshToken is "new_refresh"

  Scenario: Update subscription plan type
    Given the user has a Claude subscription with plan type "free"
    When I update the subscription plan type to "pro"
    Then the subscription planType is "pro"

  Scenario: Update subscription organization info
    Given the user has a Claude subscription
    When I update the subscription organization to:
      | organizationId   | new_org_456  |
      | organizationName | New Org Name |
    Then the subscription organizationId is "new_org_456"
    And the subscription organizationName is "New Org Name"

  Scenario: Update subscription expiration
    Given the user has a Claude subscription
    When I extend the subscription expiration
    Then the subscription expiresAt is updated

  # DELETE scenarios
  Scenario: Delete subscription by user
    Given the user has a Claude subscription
    When I delete the Claude subscription for the user
    Then no subscription exists for the user

  Scenario: Deleting user removes their Claude subscription
    Given the user has a Claude subscription
    When I delete the user "subscriber"
    Then the subscription is also removed

  # Edge cases
  Scenario: User can have only one Claude subscription
    Given the user has a Claude subscription
    When I attempt to create another Claude subscription for the same user
    Then the creation fails or replaces the existing subscription

  Scenario: Cannot create subscription for non-existent user
    When I attempt to create a Claude subscription for a non-existent user
    Then the creation fails with a reference error

  Scenario: Expired subscription is still retrievable
    Given the user has a Claude subscription that has expired
    When I retrieve the Claude subscription for the user
    Then I receive the expired subscription
    And the subscription expiresAt is in the past
