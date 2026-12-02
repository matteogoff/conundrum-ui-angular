@api
Feature: Cipher settings CRUD
  As a client of the Conundrum API
  I want to create, read, update and delete Enigma cipher settings
  So that machine configurations can be stored and reused

  Background:
    Given a valid three-rotor Enigma cipher setting named "E2E Enigma I"

  Scenario: Create a cipher setting
    When I create the cipher setting
    Then the response status is 201
    And the created cipher setting has a new id
    And the Location header points at the created cipher setting
    And the created cipher setting matches the draft

  Scenario: Read a cipher setting by id
    Given the cipher setting has been created
    When I get the cipher setting
    Then the response status is 200
    And the returned cipher setting matches the created cipher setting

  Scenario: List cipher settings
    Given the cipher setting has been created
    When I list the cipher settings
    Then the response status is 200
    And the list contains the created cipher setting

  Scenario: Update a cipher setting
    Given the cipher setting has been created
    When I update the cipher setting with name "E2E Enigma I (renamed)" and summary "Updated by the E2E suite"
    Then the response status is 200
    And the returned cipher setting matches the update
    And getting the cipher setting returns the update

  Scenario: Delete a cipher setting
    Given the cipher setting has been created
    When I delete the cipher setting
    Then the response status is 204
    And the cipher setting no longer exists

  Scenario Outline: Reject an invalid cipher setting
    Given the draft cipher setting has <problem>
    When I create the cipher setting
    Then the response status is 400
    And the response is a validation problem mentioning "<error>"

    Examples:
      | problem                                   | error                                              |
      | no name                                   | Name is required.                                  |
      | no rotors                                 | At least one rotor is required.                    |
      | a rotor starting position of "AB"         | Rotor 1 starting position must be a single letter. |
      | a rotor map with a repeated letter        | Rotor 1 map must contain each letter A-Z exactly once. |
      | a reflector that maps a letter to itself  | Reflector must pair letters with each other        |
      | a plugboard pair that reuses a letter     | reuses a letter that is already plugged            |

  Scenario: Reject an update whose body id differs from the route id
    Given the cipher setting has been created
    When I update the cipher setting with body id "000000000000000000000000"
    Then the response status is 400
    And the response is a validation problem mentioning "does not match the id in the route"

  Scenario Outline: Unknown ids are not found
    When I <action> the cipher setting with id "<id>"
    Then the response status is 404

    Examples:
      | action | id                       |
      | get    | 000000000000000000000000 |
      | update | 000000000000000000000000 |
      | delete | 000000000000000000000000 |
      | get    | not-an-object-id         |
      | update | not-an-object-id         |
      | delete | not-an-object-id         |
