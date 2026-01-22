Feature: Data Integrity and Referential Consistency
  As the authentication service
  I want data integrity enforced across related tables
  So that the database remains consistent

  Background:
    Given a local Convex database is running
    And the database is empty

  # Referential integrity scenarios
  Scenario: Account references valid user
    Given a user exists with username "refuser"
    When I link a GitHub account to the user
    Then the account userId references the user

  Scenario: Key references valid user
    Given a user exists with username "keyrefuser"
    When I store an API key for the user
    Then the key userId references the user

  Scenario: Claude subscription references valid user
    Given a user exists with username "subrefuser"
    When I create a Claude subscription for the user
    Then the subscription userId references the user

  # Cascade delete scenarios
  Scenario: Deleting user cascades to accounts
    Given a user exists with username "cascadeuser1"
    And a GitHub account is linked to the user
    When I delete the user
    Then the user no longer exists
    And no accounts reference the deleted user

  Scenario: Deleting user cascades to keys
    Given a user exists with username "cascadeuser2"
    And the user has an Anthropic API key
    When I delete the user
    Then the user no longer exists
    And no keys reference the deleted user

  Scenario: Deleting user cascades to Claude subscription
    Given a user exists with username "cascadeuser3"
    And the user has a Claude subscription
    When I delete the user
    Then the user no longer exists
    And no subscriptions reference the deleted user

  Scenario: Deleting user cascades to all related data
    Given a user exists with username "fullcascade"
    And a GitHub account is linked to the user
    And the user has an Anthropic API key
    And the user has an OpenAI API key
    And the user has a Claude subscription
    When I delete the user
    Then the user no longer exists
    And no accounts reference the deleted user
    And no keys reference the deleted user
    And no subscriptions reference the deleted user

  # Uniqueness constraint scenarios
  Scenario: Unique constraint on user provider and external ID
    Given a user exists with provider "github" and external ID "unique123"
    When I attempt to create another user with provider "github" and external ID "unique123"
    Then the operation fails with a uniqueness violation

  Scenario: Same external ID allowed for different providers
    Given a user exists with provider "github" and external ID "shared123"
    When I create a user with provider "vercel" and external ID "shared123"
    Then both users exist successfully

  Scenario: Unique constraint on account user and provider
    Given a user exists with username "accunique"
    And a GitHub account is linked to the user
    When I attempt to link another GitHub account to the same user
    Then the operation fails with a uniqueness violation

  Scenario: Unique constraint on key user and provider
    Given a user exists with username "keyunique"
    And the user has an Anthropic API key
    When I attempt to store another Anthropic API key for the same user
    Then the operation fails with a uniqueness violation

  Scenario: Same provider key allowed for different users
    Given a user exists with username "keyuser1"
    And another user exists with username "keyuser2"
    When both users store an Anthropic API key
    Then both keys exist successfully

  Scenario: Unique constraint on administrator username
    Given an administrator exists with username "uniqueadmin"
    When I attempt to create another administrator with username "uniqueadmin"
    Then the operation fails with a uniqueness violation

  # Timestamp integrity scenarios
  Scenario: Created timestamp is immutable
    Given a user exists with username "timestampuser"
    When I update the user profile
    Then the user createdAt timestamp remains unchanged
    And the user updatedAt timestamp is updated

  Scenario: Updated timestamp changes on modification
    Given a user exists with username "updatetime"
    And I note the user updatedAt timestamp
    When I wait briefly and update the user
    Then the user updatedAt timestamp has changed

  # Data type consistency scenarios
  Scenario: Timestamps are stored as numbers
    Given a user exists with username "numtimestamp"
    When I retrieve the user raw data
    Then the createdAt field is a number
    And the updatedAt field is a number
    And the lastLoginAt field is a number

  Scenario: Optional fields can be null or undefined
    Given a user exists with only required fields
    When I retrieve the user
    Then the refreshToken field is absent or null
    And the email field is absent or null
    And the name field is absent or null
