Feature: Administrator CRUD Operations
  As the authentication service
  I want to manage administrator records
  So that admin access can be controlled

  Background:
    Given a local Convex database is running
    And the database is empty

  # CREATE scenarios
  Scenario: Create an administrator
    When I create an administrator with username "adminuser"
    Then the administrator is created successfully
    And the administrator has a system-generated identifier
    And the administrator username is "adminuser"
    And the administrator has createdAt timestamp set

  # READ scenarios
  Scenario: Find administrator by username
    Given an administrator exists with username "findadmin"
    When I search for administrator by username "findadmin"
    Then I receive the administrator

  Scenario: Check if username is administrator - positive case
    Given an administrator exists with username "isadmin"
    When I check if "isadmin" is an administrator
    Then the result is true

  Scenario: Check if username is administrator - negative case
    When I check if "notadmin" is an administrator
    Then the result is false

  Scenario: List all administrators
    Given an administrator exists with username "admin1"
    And an administrator exists with username "admin2"
    And an administrator exists with username "admin3"
    When I list all administrators
    Then I receive 3 administrators

  Scenario: Find administrator returns nothing for non-existent username
    When I search for administrator by username "nonexistent"
    Then no administrator is returned

  # DELETE scenarios
  Scenario: Remove administrator by username
    Given an administrator exists with username "removeadmin"
    When I remove the administrator "removeadmin"
    Then no administrator exists with username "removeadmin"

  Scenario: Remove administrator that does not exist succeeds silently
    When I remove the administrator "nonexistent"
    Then no error occurs

  # Edge cases
  Scenario: Cannot create duplicate administrator with same username
    Given an administrator exists with username "dupeadmin"
    When I attempt to create another administrator with username "dupeadmin"
    Then the creation fails with a uniqueness error

  Scenario: Administrator username lookup is case-sensitive
    Given an administrator exists with username "CaseSensitive"
    When I check if "casesensitive" is an administrator
    Then the result is false
    When I check if "CaseSensitive" is an administrator
    Then the result is true
