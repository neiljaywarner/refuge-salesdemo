Feature: Early-access form
  Contact and waitlist share one early-access form. The default sales demo stays
  on Coming soon until the server says the form is enabled. When it is enabled,
  a visitor can send a fictional request without seeing the destination inbox.

  Scenario: Coming soon contact page does not collect a message
    Given I open the sales demo contact page
    Then I should see "Contact is coming soon"
    And the early-access form should stay hidden
    When I click "Coming soon"
    Then the coming-soon toast should be visible
    And I should see "Contact is coming soon. Thanks for your interest!"

  Scenario: Enabled form rejects an empty request
    Given the early-access form is enabled
    And I open the sales demo contact page
    Then the early-access form should be visible
    When I submit the early-access form
    Then I should eventually see "Enter your name."
    And I should see "Nothing was sent."

  Scenario: Enabled form accepts a fictional early-access request
    Given the early-access form is enabled
    And I open the sales demo waitlist page
    Then the early-access form should be visible
    When I fill the early-access form with a fictional study group
    And I submit the early-access form
    Then I should eventually see "Request received"
    And I should see "Nothing was charged."
    And the page should list only the role email addresses
