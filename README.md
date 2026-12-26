# Where Used for Jira

A Jira Cloud admin page that answers "what breaks if I change or delete this?". Search custom fields, statuses, workflows and screens by name, pick one, and see everything that depends on it:

| Item | Shows where it is used in |
|---|---|
| Custom field | screens (and tab), projects through its contexts, saved filters, workflow rules |
| Status | workflows, projects |
| Workflow | workflow schemes, projects |
| Screen | screen schemes (and operation), projects, workflow transition screens |

**Status: v0, deployed to the Forge development environment and opened on one Jira Cloud site (2026-12-26).** On that site, with one company-managed Kanban project, the usage panel was compared with Jira's own REST API for custom fields, statuses, workflows and screens, and the screens, schemes, projects and filters it listed matched. Not exercised there: field contexts limited to specific projects, workflow rules that reference a field, more than one project, and team-managed projects.

## Run it

```bash
npm install
npm test                      # logic tests, no Jira needed

npm install -g @forge/cli
forge login                   # needs an Atlassian API token
forge register                # creates your app id and writes it into manifest.yml
forge deploy
forge install                 # choose Jira and your test site
```

Then open **Jira settings → Apps → Where Used**. A free test site comes with the Atlassian developer programme.

## Layout

- [src/core.js](src/core.js): all Jira reads and cross-referencing. Takes a `get(path)` function, so it runs without Forge.
- [src/core.test.js](src/core.test.js): the tests.
- [src/frontend/index.jsx](src/frontend/index.jsx): the page (Forge UI Kit). Calls Jira as the admin viewing it; there is no backend.

## Known limits

- Company-managed (global) configuration only. Team-managed projects keep their own private statuses, workflows and fields, which are not listed.
- Filter matching is a text match on the JQL and leans towards reporting a use. A quoted value that equals the field name counts as a hit.
- Not covered yet: automation rules, boards, dashboards, field configurations, permission and notification schemes.
- Read-only. No rename, copy or delete.
- Not yet on the Marketplace. The plan is a free listing; the text and screenshots are in [listing/](listing/), and what is still missing is at the end of [listing/listing.md](listing/listing.md).

## Why this app

It came out of screening the 50 most-installed paid Data Center apps that have no Cloud version (`../marketplace-gap/dc_only_apps.csv`, December 2026). None of the 50 was an empty gap: most are impossible on Cloud, built into Cloud, or already sold on Cloud under a separate listing. This is the Cloud counterpart of Power Admin for Jira (about 2,400 Data Center installs). It was the strongest buildable candidate, but the space is contested: Optimizer for Jira (about 1,000 Cloud installs) and Admin Toolbox for Jira (about 670) overlap with it.
