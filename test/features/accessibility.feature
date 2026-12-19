Feature: Accessibility semantics
  Keyboard and assistive-technology users should get skip links, current-page markers,
  live regions, pressed states, and descriptive image text.

  Scenario: Every sales demo page exposes a skip link and main landmark
    Given I open the sales demo home page
    Then the skip link should target the main content
    And the mobile menu button should be collapsed
    Given I open the sales demo pricing page
    Then the skip link should target the main content
    Given I open the sales demo contact page
    Then the skip link should target the main content

  Scenario: Home playground exposes pressed state and polite status updates
    Given I open the sales demo home page
    Then the "Clean Slate" theme should be selected
    And the "Comfort Only" intent should be selected
    And the playground status should be announced politely
    When I click "High Contrast"
    Then the "High Contrast" theme should be selected
    And the "Clean Slate" theme should not be selected

  Scenario: Mobile menu announces expanded state and closes with Escape
    Given I open the sales demo home page
    When I open the mobile menu
    Then the mobile menu should be open
    When I press Escape
    Then the mobile menu button should be collapsed

  Scenario: Live demo screenshots include descriptive alternative text
    Given I open the sales demo home page
    Then every content image should have descriptive alternative text
    Given I open the sales demo use cases page
    Then every content image should have descriptive alternative text

  Scenario: Coming-soon toast is a polite live region
    Given I open the sales demo pricing page
    When I click "Start a pilot (Coming soon)"
    Then the coming-soon toast should be visible
