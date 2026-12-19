Feature: Interactive calm playground
  The home preview lets a visitor try reading themes, intent tags, care buttons,
  and the tap-to-play GIPHY sample without leaving the sales demo.

  Background:
    Given I open the sales demo home page

  Scenario: Clean Slate is the default reading theme
    Then the "Clean Slate" theme should be selected
    And the "Sage" theme should not be selected
    And the playground status should be announced politely

  Scenario: Visitor can preview each calm reading theme
    When I click "Sage"
    Then the "Sage" theme should be selected
    And I should see "Previewing Sage reading theme."
    When I click "Monastic Dark"
    Then the "Monastic Dark" theme should be selected
    And I should see "Previewing Monastic Dark reading theme."
    When I click "High Contrast"
    Then the "High Contrast" theme should be selected
    And I should see "Previewing High Contrast reading theme."
    When I click "Clean Slate"
    Then the "Clean Slate" theme should be selected

  Scenario: Visitor can switch from Comfort Only to Prayer Request
    Then the "Comfort Only" intent should be selected
    And I should see "Quiet check-in: Rough week at home"
    And I should not see "Prayer note: Surgery on Thursday morning"
    When I click "Prayer Request"
    Then the "Prayer Request" intent should be selected
    And I should see "Prayer note: Surgery on Thursday morning"
    And I should see "Showing sample post with Prayer Request tag."
    And I should not see "Quiet check-in: Rough week at home"

  Scenario: Quiet care button stays gentle and reversible
    When I click "Send quiet care"
    Then I should see "Quiet care sent"
    And I should see "Quiet care sent gently with zero noisy alerts."
    When I click "Quiet care sent"
    Then I should see "Send quiet care"
    And I should see "Care reaction cleared."

  Scenario: Prayer care button stays gentle and reversible
    When I click "Prayer Request"
    And I click "I am praying"
    Then I should see "Praying noted"
    And I should see "Praying noted quietly for the organizer."

  Scenario: Calm GIPHY preview stays still until tapped
    Then I should see "Tap to preview animated text"
    And I should see "Powered by GIPHY"
    And I should see "PG family-safe ceiling enforced"
    When I click "Tap to preview animated text"
    Then I should see "Way to finish your first 5K!"
    And I should see "Playing gently after your tap. Zero surprise sound in the feed."
