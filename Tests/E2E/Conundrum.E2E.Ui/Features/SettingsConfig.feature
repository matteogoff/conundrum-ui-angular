@ui
Feature: Settings Config
  As a cipher operator
  I want to create and remove cipher settings on the Settings Config page
  So that the settings I need are available for encrypting

  Scenario: Saved settings are listed
    Given a cipher setting named "E2E Listed" with summary "Seeded through the API" exists
    When I open the Settings Config page
    Then the saved settings list shows "E2E Listed" with summary "Seeded through the API"

  Scenario: Save a new setting
    Given I am on the Settings Config page
    When I choose the cipher type "Enigma"
    And I fill in a new setting:
      | field              | value             |
      | Name               | E2E From the UI   |
      | Summary            | Typed in the form |
      | Starting positions | qev               |
      | Plugboard pairs    | ab, cd            |
    And I save the setting
    Then I see that "E2E From the UI" was saved
    And the name and summary fields are cleared
    And the saved settings list shows "E2E From the UI" with summary "Typed in the form"
    And "E2E From the UI" is stored with starting positions "QEV" and plugboard pairs "AB CD"

  Scenario: Save a Caesar setting
    Given I am on the Settings Config page
    When I choose the cipher type "Caesar"
    And I enter the name "E2E Caesar"
    And I save the setting
    Then I see that "E2E Caesar" was saved
    And the saved settings list describes "E2E Caesar" as "Map ABCDEFGHIJKLMNOPQRSTUVWXYZ · Start D · Step 0"

  Scenario: Build and test an M4 before saving it
    Given I am on the Settings Config page
    When I choose the cipher type "Enigma"
    And I choose the Enigma model "Enigma M4"
    And I put rotor "VIII" in the "Left rotor" slot
    And I type "AAAAA" in the Test panel
    Then the Test panel shows 5 letters
    When I enter the name "E2E M4"
    And I save the setting
    Then I see that "E2E M4" was saved
    And the saved settings list describes "E2E M4" as "M4 · UKW B-thin · Walzen Beta VIII II III"

  Scenario: An unsaved setting is still there after a reload
    Given I am on the Settings Config page
    When I enter the name "E2E Unsaved"
    And I open the Settings Config page
    Then the name field shows "E2E Unsaved"

  Scenario: Start a message from a saved setting
    Given a cipher setting named "E2E For a message" exists
    And I am on the Settings Config page
    When I start a new message with "E2E For a message"
    Then a new message opens from "E2E For a message"

  Scenario: Save is disabled until a name is entered
    Given I am on the Settings Config page
    Then the Save setting button is disabled
    When I enter the name "E2E Draft"
    Then the Save setting button is enabled

  Scenario: Server validation errors are shown
    Given I am on the Settings Config page
    When I choose the cipher type "Enigma"
    And I fill in a new setting named "E2E Invalid" with plugboard pairs "AA"
    And I save the setting
    Then I see the error "Plugboard pair 'AA' must be two different letters A-Z."
    And no setting named "E2E Invalid" is stored

  Scenario: Delete a saved setting
    Given a cipher setting named "E2E To delete" exists
    And I am on the Settings Config page
    When I delete "E2E To delete" from the saved settings
    Then the saved settings list no longer shows "E2E To delete"
    And no setting named "E2E To delete" is stored
