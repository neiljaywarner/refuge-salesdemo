@pending
Feature: Waitlist and lead capture
  Pending: issues #2, #11, and #13. The waitlist currently shows the same coming-soon
  card as contact and does not collect names or emails.

  Scenario: Organizer can join the waitlist
    Given I open the sales demo waitlist page
    Then I should see "Join the waitlist"
    When I submit a waitlist request for a fictional study group
    Then I should see that the waitlist request was saved

  Scenario: Early-access delivery stays on the server
    Given I open the sales demo contact page
    When I submit an early-access request
    Then the inbox address should stay on the server
    And the page should still list no public email
