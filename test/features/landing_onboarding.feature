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
    And I should see a link "Request early access" pointing to "mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry"
    And I should see "Proposed $49/mo per community."
    And I should see "Zero paid customers or made-up metrics."

  Scenario: Pilot call to action routes to sales email without pretending a message was sent
    Then I should see a link "Start a pilot (Coming soon)" pointing to "mailto:sales@refugesite.com?subject=Refuge%20pilot%20inquiry"
    And I should not see "nothing was sent or saved"

  Scenario: Visitor can open the before-and-after story
    Then I should see "See the difference in 60 seconds"
    And I should see "Before: Typical Group Text"
    And I should see "After: 1 Calm Refuge Rhythm Card"
    And I should see a link "Open the print-friendly 1-page summary" pointing to "/pilot/#share"
