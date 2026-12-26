# Marketplace listing: Where Used for Jira

Paste-ready text for the Marketplace submission form. Each block is under the limit shown in its heading. Pricing: **Free**.

## App name (max 60)

```
Where Used for Jira
```

## Tagline (max 130)

```
See what depends on a custom field, status, workflow or screen before you change or delete it
```

## Highlight 1

Screenshot: `highlight-1-search.png`

### Title (max 50)

```
Search your whole Jira configuration
```

### Summary (max 220)

```
Custom fields, statuses, workflows and screens sit in one list. Type part of a name or filter by type to find the item you are about to change.
```

### Caption (max 220)

```
One searchable list of every custom field, status, workflow and screen on the site.
```

## Highlight 2

Screenshot: `highlight-2-custom-field.png`

### Title (max 50)

```
Check a custom field before you touch it
```

### Summary (max 220)

```
Pick a field to see the screens and tabs it sits on, the projects its contexts cover, the saved filters that mention it, and the workflows whose rules reference it.
```

### Caption (max 220)

```
The Team field: on three screens, available to all projects, and not used by any filter or workflow rule.
```

## Highlight 3

Screenshot: `highlight-3-status.png`

### Title (max 50)

```
Find statuses, workflows and screens nobody uses
```

### Summary (max 220)

```
A status lists its workflows and projects. A workflow lists its schemes and projects. A screen lists its screen schemes, projects and transitions. Anything with no dependents says "Not used".
```

### Caption (max 220)

```
The In Progress status: used by four workflows and one project.
```

## More details (max 1000)

```
Where Used adds one page to Jira admin settings. It answers one question: what depends on this?

• Custom field: screens and tabs, projects through its contexts, saved filters, workflow rules
• Status: workflows, projects
• Workflow: workflow schemes, projects
• Screen: screen schemes and what they use it for, projects, workflow transitions

The app is read-only and never changes your configuration. It has no server of its own, stores nothing, and sends nothing outside Atlassian. The page reads Jira as the admin who is viewing it.

Limits to know about:
• Company-managed configuration only. Team-managed projects keep their own statuses, workflows and fields, and those are not listed.
• Filters are matched on the text of their JQL, and the match leans towards reporting a use.
• Automation rules, boards, dashboards, field configurations, and permission and notification schemes are not covered yet.
```

## Release summary (max 80)

```
First release: usage lookup for custom fields, statuses, workflows and screens
```

## Category and keywords

Suggested category: Admin tools. Suggested keywords: custom fields, configuration, cleanup, workflows, audit. The form's own category list and keyword limit were not checked, so pick the closest it offers.

## Scope justifications

The form asks why the app needs each scope. All three are used for reading only; the app makes no write calls.

| Scope | Why the app needs it |
|---|---|
| `read:jira-work` | Reads the list of custom fields, projects and saved filters (with their JQL), to show names and to find filters that mention a field. |
| `manage:jira-configuration` | Reads statuses, workflows, workflow schemes and field contexts. Jira only exposes these under this scope. |
| `manage:jira-project` | Reads screens, screen tabs and screen schemes. Jira only exposes these under this scope. |

## Privacy and security answers

| Question | Answer |
|---|---|
| Does the app store customer data? | No. It uses no Forge storage and no database. |
| Does the app send data outside Atlassian? | No. It has no remote backend, no external requests and no analytics. |
| Does the app run backend code? | No. It is a single UI Kit page, so it writes no logs. |
| Whose permissions does it use? | The Jira admin viewing the page. Requests go from the page to Jira's REST API as that user. |
| Does it show personal data? | Only the display name of a saved filter's owner, read from Jira and shown on the page. It is not stored or sent anywhere. |
| Is it eligible for Runs on Atlassian? | The Forge CLI reported the deployed production version as eligible. |

## Links

- Documentation URL: https://naresh-lokhande.github.io/where-used-for-jira/
- Privacy policy URL: https://naresh-lokhande.github.io/where-used-for-jira/privacy
- Support URL: https://github.com/Naresh-lokhande/where-used-for-jira/issues
- End-user terms: select Atlassian's standard agreement in the form, or supply your own.

## Artwork

- Logo, 144×144: `logo.png` (source `logo.svg`)
- Banner, 1120×548: `banner.png` (source `banner.svg`)
