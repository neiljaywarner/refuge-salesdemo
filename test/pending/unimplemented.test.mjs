import { describe, it } from 'node:test';

describe('Pending sales demo specs', () => {
  it('Pending: real contact form with no public email (#2, #13)', {
    skip: 'Pending: contact form is not implemented (#2, #13)',
  }, () => {});

  it('Pending: waitlist signup that stores a request (#2, #11)', {
    skip: 'Pending: waitlist form is not implemented (#2, #11)',
  }, () => {});

  it('Pending: server-side early-access delivery (#13)', {
    skip: 'Pending: lead capture is not turned on (#13)',
  }, () => {});

  it('Pending: direct messages in the live demo (roadmap Soon)', {
    skip: 'Pending: direct messages are still marked Soon on the roadmap',
  }, () => {});

  it('Pending: events and RSVPs in the live demo (roadmap Soon)', {
    skip: 'Pending: events are still marked Soon on the roadmap',
  }, () => {});

  it('Pending: group video calls and guest links (roadmap Soon)', {
    skip: 'Pending: group video and guest links are still marked Soon',
  }, () => {});

  it('Pending: sequential courses module (roadmap Planned)', {
    skip: 'Pending: courses remain a planned module',
  }, () => {});

  it('Pending: proposed billing checkout (#11)', {
    skip: 'Pending: nothing is for sale yet, and billing is not implemented (#11)',
  }, () => {});

  it('Pending: launch-gate privacy page, sitemap, and social cards (#16)', {
    skip: 'Pending: launch gate items are not implemented (#16)',
  }, () => {});
});
