Feature: Tenant and demo switching
  Organizers can move between the fictional community, running club, and golf club demos
  without mixing sample data or claiming those clubs are real customers.

  Scenario: Home live-proof cards open each fictional demo
    Given I open the sales demo home page
    Then I should see "See the live demos right now"
    And I should see "Every demo uses fictional clubs, made-up guest names, and sample data."
    And I should see a link "Open live community demo" pointing to "https://demo.refugesite.com"
    And I should see a link "Open running club demo" pointing to "https://refuge-runclub-demo.web.app"
    And I should see a link "Open golf club demo" pointing to "https://refuge-golfclub-demo.web.app"
    And I should see "Refuge Community Demo (Northstar Maker Collective)"
    And I should see "Running Club Schedule (Lakeside Run Club)"
    And I should see "Golf League Tee Sheet (Cedar Hollow Golf Club)"

  Scenario: Use cases page switches among the three live demos
    Given I open the sales demo use cases page
    Then I should see a link "Running club demo" pointing to "https://refuge-runclub-demo.web.app"
    And I should see a link "Golf club demo" pointing to "https://refuge-golfclub-demo.web.app"
    And I should see a link "Community demo" pointing to "https://demo.refugesite.com"
    And I should see "made-up guest names"
    And I should see "Soon"

  Scenario: Visitor can move from home to use cases and back through main navigation
    Given I open the sales demo home page
    When I follow "Use cases"
    Then the page title should include "Use cases"
    And the main navigation should mark "Use cases" as the current page
    When I follow "Home"
    Then the page title should include "Refuge (demo)"
    And the main navigation should mark "Home" as the current page
