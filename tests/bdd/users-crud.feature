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