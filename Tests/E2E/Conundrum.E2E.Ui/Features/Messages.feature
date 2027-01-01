@ui
Feature: Messages
  As a cipher operator
  I want to work on several messages, each with its own machine
  So that one message never disturbs another

  Scenario: A typed message decrypts back to itself
    Given a cipher setting named "E2E Round trip" exists
    And I am on the Messages page
    When I start a message from "E2E Round trip"
    And I type "HELLOWORLD" on the keyboard
    Then the tape shows 10 enciphered letters
    When I clear the message
    And I type the enciphered letters on the keyboard
    Then the tape reads "HELLO WORLD"

  Scenario: A Caesar message is read back with Decrypt
    Given I am on the Settings Config page
    When I choose the cipher type "Caesar"
    And I enter the name "E2E Classic"
    And I save the setting
    And I start a new message with "E2E Classic"
    And I type "ATTACKATDAWN" on the keyboard
    Then the tape reads "DWWDF NDWGD ZQ"
    When I clear the message
    And I switch the machine to "Decrypt"
    And I type "DWWDFNDWGDZQ" on the keyboard
    Then the tape reads "ATTAC KATDA WN"

  Scenario: An Autokey message is read back with Decrypt
    Given I am on the Settings Config page
    When I choose the cipher type "Vigenère"
    And I choose the Vigenère variant "Autokey"
    And I enter the key "Queenly"
    And I enter the name "E2E Queenly"
    And I save the setting
    And I start a new message with "E2E Queenly"
    And I type "ATTACK AT DAWN" on the keyboard
    Then the tape reads "QNXEPV YT WTWP"
    When I clear the message
    And I switch the machine to "Decrypt"
    And I type "QNXEPVYTWTWP" on the keyboard
    Then the tape reads "ATTAC KATDA WN"

  Scenario: A Quagmire III reads the first panel of Kryptos
    Given I am on the Settings Config page
    When I choose the cipher type "Vigenère"
    And I choose the Vigenère variant "Quagmire III"
    And I enter the key "Palimpsest"
    And I enter the name "E2E Kryptos"
    And I save the setting
    Then the saved settings list describes "E2E Kryptos" as "Quagmire III · Key PALIMPSEST · Alphabet KRYPTOSABCDEFGHIJLMNQUVWXZ · Bypass ␣"
    When I start a new message with "E2E Kryptos"
    And I switch the machine to "Decrypt"
    And I type "EMUFPHZLRFAXYUSD" on the keyboard
    Then the tape reads "BETWE ENSUB TLESH A"

  Scenario: The start can be set before the first letter only
    Given a cipher setting named "E2E Start" exists
    And I am on the Messages page
    When I start a message from "E2E Start"
    And I turn the "Right rotor" up one letter
    Then the "Right rotor" shows "B"
    When I press the on-screen key "X"
    Then the "Right rotor" is locked
    When I clear the message
    Then the "Right rotor" shows "B"
    And the "Right rotor" is not locked

  Scenario: A pasted message leaves the tape alone
    Given a cipher setting named "E2E Paste" exists
    And I am on the Messages page
    When I start a message from "E2E Paste"
    And I paste "HELLOWORLD" and encode it
    Then the pasted message is enciphered to 10 letters
    And the tape is empty

  Scenario: Messages are still there after a reload
    Given a cipher setting named "E2E First" exists
    And a cipher setting named "E2E Second" exists
    And I am on the Messages page
    When I start a message from "E2E First"
    And I type "ONE" on the keyboard
    And I start another message from "E2E Second"
    And I open the Messages page
    Then the message tabs are "E2E First" and "E2E Second"
    When I choose the message "E2E First"
    Then the tape shows 3 enciphered letters

  Scenario: A closed message can be brought back
    Given a cipher setting named "E2E Closed" exists
    And I am on the Messages page
    When I start a message from "E2E Closed"
    And I type "ABC" on the keyboard
    And I close the message "E2E Closed"
    Then no messages are open
    When I undo closing the message
    Then the tape shows 3 enciphered letters
