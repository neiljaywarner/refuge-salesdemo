Feature: Branding and honesty checks
  Every sales demo page should keep Refuge branding, proposed pricing, and honest
  Now versus Soon language. The only public addresses are the sales and support roles.

  Scenario: Pricing page shows the proposed offer and coming-soon scope
    Given I open the sales demo pricing page
    Then I should see "$49/mo (proposed) for a community or group."
    And I should see "Nothing is for sale yet, and pricing may change."
    And I should see "Events (coming soon)"
    And I should see "Direct messages (coming soon)"
    And I should see "Group video and guest links (coming soon)"
    And the main navigation should mark "Pricing" as the current page

  Scenario: Roadmap keeps Now and Soon in the honest buckets
    Given I open the sales demo roadmap page
    Then I should see "Now, soon, and planned."
    And I should see "Spaces"
    And I should see "Feed"
    And I should see "Direct messages"
    And I should see "Events"
    And I should see "Group video calls with guest links."

  Scenario: Product pages keep proposed branding and the pilot call to action
    Given I open the sales demo communities page
    Then I should see "Refuge Communities"
    And I should see "Start a pilot (Coming soon)"
    Given I open the sales demo video page
    Then I should see "Refuge Video"
    Given I open the sales demo courses page
    Then I should see "Refuge Courses"
    Given I open the sales demo groups page
    Then I should see "Refuge for Churches and Groups"

  Scenario: Compare page stays fair and names the calm GIPHY difference
    Given I open the sales demo compare page
    Then I should see "Refuge vs Circle"
    And I should see "Powered by GIPHY"
    And I should see "still preview"
    And I should see "animated text"

  Scenario: Contact and waitlist pages use email CTAs and list only role addresses
    Given I open the sales demo contact page
    Then I should see "Request early access"
    And I should see "Email us about a pilot"
    And I should see a link "Email sales@refugesite.com" pointing to "mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry"
    And the early-access form should not be rendered
    And the page should list only the role email addresses
    Given I open the sales demo waitlist page
    Then I should see "Email us about a pilot"
    And I should see a link "Email sales@refugesite.com" pointing to "mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry"
    And the early-access form should not be rendered
    And the page should list only the role email addresses
