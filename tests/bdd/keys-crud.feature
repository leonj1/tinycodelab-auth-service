Feature: API Keys CRUD Operations
  As the authentication service
  I want to manage API keys for various AI providers
  So that users can store and retrieve their service credentials

  Background:
    Given a local Convex database is running
    And the database is empty
    And a user exists with username "keyowner"

  # CREATE scenarios
  Scenario: Store an Anthropic API key for a user
    When I store an API key for the user with:
      | provider | anthropic     |
      | value    | sk-ant-xxxxx  |
    Then the key is created successfully
    And the key has a system-generated identifier
    And the key is linked to the user
    And the key provider is "anthropic"

  Scenario: Store an OpenAI API key for a user
    When I store an API key for the user with:
      | provider | openai        |
      | value    | sk-proj-xxxxx |
    Then the key is created successfully
    And the key provider is "openai"

  Scenario: Store keys for multiple providers
    When I store an API key for the user with:
      | provider | anthropic     |
      | value    | sk-ant-key1   |
    And I store an API key for the user with:
      | provider | openai        |
      | value    | sk-openai-key |
    And I store an API key for the user with:
      | provider | cursor        |
      | value    | cursor-key    |
    Then the user has 3 API keys stored

  Scenario Outline: Store API key for each supported provider
    When I store an API key for the user with:
      | provider | <provider>    |
      | value    | test-key-val  |
    Then the key is created successfully
    And the key provider is "<provider>"

    Examples:
      | provider   |
      | anthropic  |
      | openai     |
      | cursor     |
      | gemini     |
      | aigateway  |
      | factoryai  |
      | opencode   |
      | zai        |

  # READ scenarios
  Scenario: Retrieve API key by user and provider
    Given a user has an Anthropic API key "sk-ant-retrieve"
    When I retrieve the API key for user and provider "anthropic"
    Then I receive the key with value "sk-ant-retrieve"

  Scenario: Retrieve all API keys for a user
    Given a user has an Anthropic API key "sk-ant-1"
    And the user has an OpenAI API key "sk-openai-2"
    When I retrieve all API keys for the user
    Then I receive 2 API keys

  Scenario: Retrieve key returns nothing for non-existent provider
    When I retrieve the API key for user and provider "gemini"
    Then no key is returned

  # UPDATE scenarios
  Scenario: Update an existing API key value
    Given a user has an Anthropic API key "old-key-value"
    When I update the Anthropic API key to "new-key-value"
    Then the key value is "new-key-value"
    And the key updatedAt timestamp is updated

  Scenario: Upsert creates key if not exists
    When I upsert an API key for user with provider "gemini" and value "gemini-new"
    Then the key is created successfully
    And the key value is "gemini-new"

  Scenario: Upsert updates key if exists
    Given a user has a Cursor API key "cursor-old"
    When I upsert an API key for user with provider "cursor" and value "cursor-updated"
    Then exactly one key exists for user and provider "cursor"
    And the key value is "cursor-updated"

  # DELETE scenarios
  Scenario: Delete API key by user and provider
    Given a user has an Anthropic API key "to-delete"
    When I delete the API key for user and provider "anthropic"
    Then no key exists for user and provider "anthropic"

  Scenario: Deleting user removes all their API keys
    Given a user has an Anthropic API key "cascade-key-1"
    And the user has an OpenAI API key "cascade-key-2"
    When I delete the user "keyowner"
    Then all API keys for that user are removed

  # Edge cases
  Scenario: Cannot store duplicate key for same user and provider
    Given a user has an Anthropic API key "existing-key"
    When I attempt to store another Anthropic API key for the same user
    Then the storage fails with a uniqueness error

  Scenario: Cannot store key for non-existent user
    When I attempt to store an API key for a non-existent user
    Then the storage fails with a reference error
