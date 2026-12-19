@pending
Feature: Unreleased product journeys
  Pending: roadmap Soon and Planned items. Direct messages, events, group video,
  guest links, courses, billing, and a public privacy or sitemap launch gate are
  not implemented on this sales demo.

  Scenario: Member can send a direct message
    Given I open the path "https://demo.refugesite.com"
    Then I should see "Direct messages"

  Scenario: Organizer can publish an event
    Given I open the sales demo home page
    Then I should see "Create event"

  Scenario: Member can join a group video call with a guest link
    Given I open the sales demo video page
    Then I should see "Join call"

  Scenario: Learner can open a sequential course
    Given I open the sales demo courses page
    Then I should see "Lesson 1"

  Scenario: Founding community can start proposed billing
    Given I open the sales demo pricing page
    Then I should see "Start billing"

  Scenario: Launch gate publishes sitemap, social cards, and a privacy page
    Given I open the path "/privacy/"
    Then I should see "Privacy"
    And I should see a sitemap
