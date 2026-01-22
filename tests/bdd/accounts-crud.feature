Feature: Account CRUD Operations
  As the authentication service
  I want to manage linked accounts for users
  So that users can connect multiple external accounts

  Background:
    Given a local Convex database is running
    And the database is empty
    And a user exists with username "accountowner"

  # CREATE scenarios
  Scenario: Link a GitHub account to a user
    When I link a GitHub account to the user with:
      | externalUserId | gh_acc_123    |
      | accessToken    | ghp_acc_token |
      | username       | linkedaccount |
    Then the account is created successfully
    And the account has a system-generated identifier
    And the account is linked to the user
    And the account provider is "github"

  Scenario: Link account with optional fields
    When I link a GitHub account to the user with:
      | externalUserId | gh_full_acc   |
      | accessToken    | ghp_full_tok  |
      | refreshToken   | ghp_ref_tok   |
      | scope          | read:user     |
      | username       | fullaccount   |
    Then the account is created successfully
    And the account refreshToken is "ghp_ref_tok"
    And the account scope is "read:user"

  # READ scenarios
  Scenario: Find account by user and provider
    Given a GitHub account is linked to the user with external ID "linked_ext_1"
    When I search for accounts by user and provider "github"
    Then I receive the linked account

  Scenario: Find user by connected GitHub account
    Given a GitHub account is linked to the user with external ID "connected_gh_123"
    When I search for a user by GitHub connection "connected_gh_123"
    Then I receive the user with username "accountowner"

  Scenario: Find accounts returns empty when user has no linked accounts
    Given a new user exists with username "noaccount"
    When I search for accounts by user "noaccount" and provider "github"
    Then no account is returned

  # UPDATE scenarios
  Scenario: Update account tokens
    Given a GitHub account is linked to the user with external ID "update_acc_1"
    When I update the account with new access token "updated_acc_token"
    Then the account accessToken is "updated_acc_token"
    And the account updatedAt timestamp is updated

  Scenario: Update account expiration
    Given a GitHub account is linked to the user with external ID "expire_acc_1"
    When I update the account with expiration in the future
    Then the account expiresAt is set

  # DELETE scenarios
  Scenario: Unlink account from user
    Given a GitHub account is linked to the user with external ID "unlink_acc_1"
    When I unlink the account from the user
    Then the account no longer exists
    And the user still exists

  Scenario: Deleting user removes all linked accounts
    Given a GitHub account is linked to the user with external ID "cascade_acc_1"
    And another GitHub account is linked with external ID "cascade_acc_2"
    When I delete the user "accountowner"
    Then all accounts for that user are removed

  # Edge cases
  Scenario: Cannot link duplicate account with same user and provider
    Given a GitHub account is linked to the user with external ID "dupe_acc_1"
    When I attempt to link another GitHub account to the same user
    Then the linking fails with a uniqueness error

  Scenario: Cannot link account to non-existent user
    When I attempt to link a GitHub account to a non-existent user
    Then the linking fails with a reference error
