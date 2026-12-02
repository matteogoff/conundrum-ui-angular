@ui
Feature: Navigation
  As a user of the Conundrum UI
  I want to move between the encrypt/decrypt and settings pages
  So that I can reach each part of the app

  Scenario: The home page opens Encrypt / Decrypt
    When I open the home page
    Then I am on the "/encrypt-decrypt" page
    And I see the navigation links "Encrypt / Decrypt" and "Settings Config"

  Scenario: Navigate to Settings Config
    Given I open the home page
    When I follow the "Settings Config" link
    Then I am on the "/settings-config" page
