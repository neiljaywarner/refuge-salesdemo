@pending
Feature: Real contact form
  Pending: issues #2 and #13. Contact is a coming-soon card today. These scenarios
  become active only after a no-public-email contact form is implemented.

  Scenario: Visitor can send a contact message without seeing a public email
    Given I open the sales demo contact page
    Then I should see "Send message"
    And I should not see a public email address
    When I submit a contact message with a reply address
    Then I should see that the message was received

  Scenario: Empty contact form is rejected accessibly
    Given I open the sales demo contact page
    When I submit the contact form with no reply address
    Then I should see "Enter a reply address"
