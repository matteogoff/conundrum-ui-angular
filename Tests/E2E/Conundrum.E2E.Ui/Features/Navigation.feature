@ui
Feature: Navigation
  As a user of the Conundrum UI
  I want to move between the messages and settings pages
  So that I can reach each part of the app

  Scenario: The home page opens Messages
    When I open the home page
    Then I am on the "/encrypt-decrypt" page
    And I see the navigation links "Messages" and "Settings"

  Scenario: Navigate to Settings
    Given I open the home page
    When I follow the "Settings" link
    Then I am on the "/settings-config" page
