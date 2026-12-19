Feature: Pilot hub and organizer journeys
  The Pilots page is the walkthrough for organizers, partners, and investors,
  including FAQ accordions and a print-friendly one-page summary.

  Background:
    Given I open the sales demo pilots page

  Scenario: Pilots page is the current navigation item
    Then the main navigation should mark "Pilots" as the current page
    And I should see "white-glove"
    And I should see "$49/mo"

  Scenario: Organizer FAQ answers the home-screen and migration questions
    Then I should see "Do my members have to download an app or remember app-store passwords?"
    And I should see "save your community straight to their phone home screen"
    When I click "Can we keep our past introductions or weekly notes?"
    Then I should see "spreadsheet import"
    When I click "What does switching from Circle, Discord, GroupMe, or BAND look like?"
    Then I should see "20-minute call"

  Scenario: Partner preview uses fictional sample chapters
    Then I should see "Northside Study Circle"
    And I should see "Oak Park Running Chapter"
    And I should see "Westside Golf League"
    And I should see "Separate private data box #1"

  Scenario: Three-minute demo script keeps Soon guardrails visible
    Then I should see "3-minute live demo walkthrough"
    And I should see "Events"
    And I should see "Direct messages"
    And I should see "Group video"
    And I should see "Guest links"
    And I should see "Courses"

  Scenario: Print summary can be requested without collecting contact details
    Then I should see "One-page summary to share with your team"
    When I click "Print or save 1-page summary"
    Then the print summary control should request a print-friendly handout
