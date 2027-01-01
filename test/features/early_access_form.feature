Feature: Early-access email contact
  Contact and waitlist pause the interactive form and route early-access and
  pilot inquiries to sales@refugesite.com via mailto links.

  Scenario: Contact page offers sales mailto CTA and renders no form
    Given I open the sales demo contact page
    Then I should see "Request early access"
    And I should see "Email us about a pilot"
    And I should see a link "Email sales@refugesite.com" pointing to "mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry"
    And the early-access form should not be rendered
    And the page should list only the role email addresses

  Scenario: Waitlist page offers sales mailto CTA and renders no form even if an API is present
    Given the early-access form is enabled
    And I open the sales demo waitlist page
    Then I should see "Email us about a pilot"
    And I should see a link "Email sales@refugesite.com" pointing to "mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry"
    And the early-access form should not be rendered
    And the page should list only the role email addresses
