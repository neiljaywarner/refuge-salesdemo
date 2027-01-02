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

  Scenario: Pricing page keeps a polite status region and sales mailto CTA
    Given I open the sales demo pricing page
    Then the site toast should be a polite live region
    And I should see a link "Start a pilot (Coming soon)" pointing to "mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry"
