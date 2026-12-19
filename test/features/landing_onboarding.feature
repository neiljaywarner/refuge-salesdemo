Feature: Landing and onboarding
  A first-time visitor should understand that this is a demo, see the weekly-rhythm pitch,
  and find a clear next step without being asked for an email.

  Background:
    Given I open the sales demo home page

  Scenario: Home page introduces Refuge as a demo, not a live product
    Then I should see "Demo, not live yet."
    And I should see "A quiet, members-only home built around your group's weekly rhythm."
    And I should see "Spaces and a feed are in the live demo now."
    And I should see "Messages, events, and group video are coming soon"
    And the page should be marked noindex

  Scenario: Home page offers honest next steps
    Then I should see a link "Try the live demo" pointing to "https://demo.refugesite.com"
    And I should see a link "How pilots & direction work" pointing to "/pilot/"
    And I should see a link "Request early access" pointing to "/contact/"
    And I should see "Proposed $49/mo per community."
    And I should see "Zero paid customers or made-up metrics."

  Scenario: Coming soon call to action never pretends a message was sent
    When I click "Start a pilot (Coming soon)"
    Then the coming-soon toast should be visible
    And I should see "Contact is coming soon. Thanks for your interest!"
    And I should not see "nothing was sent or saved"

  Scenario: Visitor can open the before-and-after story
    Then I should see "See the difference in 60 seconds"
    And I should see "Before: Typical Group Text"
    And I should see "After: 1 Calm Refuge Rhythm Card"
    And I should see a link "Open the print-friendly 1-page summary" pointing to "/pilot/#share"
