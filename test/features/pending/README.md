# Pending sales demo specs

These Gherkin files are executable specifications for work that is **not implemented** on the sales demo yet.

- They are tagged `@pending` and live in this folder so the BDD runner skips them.
- They must not fail CI on `main`.
- When a feature ships, move the scenarios into `test/features/`, drop `@pending`, and add matching step definitions.

Issue references:

- Lead capture and the sales-site epic: #11
- Launch gate (sitemap, social cards, privacy, accessibility pass): #16
- Direct messages, events, group video, guest links, and courses: roadmap Soon / Planned

The early-access contact and waitlist form is implemented. Default pages stay on Coming soon until `/api/contact` is enabled. Active coverage lives in `test/features/early_access_form.feature`.
