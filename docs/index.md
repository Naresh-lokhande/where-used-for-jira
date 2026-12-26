# Where Used for Jira: documentation

Where Used adds one page to Jira's admin settings. You search for a custom field, status, workflow or screen, pick it, and see what depends on it. Use it before you change or delete something, or to find configuration nobody uses.

The app only reads. It never changes your Jira configuration.

## Requirements

- Jira Cloud
- You must be a Jira admin. The page reads Jira with your own permissions.

## Install

1. In Jira, go to **Apps → Explore more apps** and search for "Where Used for Jira".
2. Select **Get app**.
3. Review the three permissions the app asks for (listed under [Permissions](#permissions)) and confirm.

## Open the page

Go to **Jira settings → Apps**. Where Used is in the sidebar under **Apps**.

## Find an item

The page lists every custom field, status, workflow and screen on the site.

- **Search by name:** type any part of the name. The search ignores upper and lower case.
- **Type:** limit the list to one kind of item.
- **Sort:** select the **Type** or **Name** column heading.

The **Details** column gives a quick summary:

| Type | Details shown |
|---|---|
| Custom field | Number of screens and contexts, and the date it was last used if Jira reports one |
| Status | Its category: To do, In progress or Done |
| Workflow | Number of statuses and transitions |
| Screen | The screen's description |

## See where an item is used

Select an item's name. A panel opens above the list with one group for each kind of place the item can be used. Each group shows a count. A group with nothing in it says **Not used**. Select **Close** to dismiss the panel.

### Custom field

| Group | What it lists |
|---|---|
| Screens | Every screen the field is on, with the tab |
| Projects (through contexts) | The projects each of the field's contexts applies to, with the context name. A context that applies everywhere shows as "All projects". |
| Filters | Saved filters whose JQL mentions the field, with the filter's owner |
| Workflows | Workflows with a transition rule (condition, validator or post function) that refers to the field |

### Status

| Group | What it lists |
|---|---|
| Workflows | Workflows that contain the status |
| Projects | Projects that use the status through their workflows |

### Workflow

| Group | What it lists |
|---|---|
| Workflow schemes | Schemes that include the workflow |
| Projects | Projects that use the workflow |

### Screen

| Group | What it lists |
|---|---|
| Screen schemes | Schemes that use the screen, with the operation in brackets: default, create, edit or view |
| Projects | Projects that reach the screen through their issue type screen scheme |
| Workflow transitions | Transitions that show the screen, written as "workflow: transition" |

## Reading the results

- **Not used in every group** means nothing the app checks depends on the item. Read [Limits](#limits) before you delete it, because the app does not check everything.
- **A name shown as `#` and a number**, such as `#10042`, is an item Jira reported by id but did not let you see by name. This usually means a project you cannot browse.
- **The lists are read once when the page opens.** If you change something in Jira, reload the page to see it.

## Permissions

| Permission | Why the app needs it |
|---|---|
| `read:jira-work` | To read custom fields, projects and saved filters |
| `manage:jira-configuration` | To read statuses, workflows, workflow schemes and field contexts |
| `manage:jira-project` | To read screens, screen tabs and screen schemes |

Jira has no read-only version of the last two permissions. The app makes no requests that create, change or delete anything.

## Your data

The app has no server and stores nothing. The page reads Jira from your browser and shows the result. Nothing is sent outside Atlassian. See the [privacy policy](privacy.md).

## Limits

- **Company-managed configuration only.** Team-managed projects keep their own statuses, workflows and fields, and those are not listed.
- **Filter matching reads the JQL as text.** It leans towards reporting a use: a filter that searches for a value equal to the field's name is also listed.
- **Not checked yet:** automation rules, boards, dashboards, field configurations, permission schemes and notification schemes. A field that shows "Not used" can still be used in one of these.

## Troubleshooting

| What you see | What to do |
|---|---|
| "Some configuration could not be read", with a type and a number such as 403 | Jira refused to list that type. Check that you are a Jira admin, then reload the page. The other types still work. |
| "Could not load usage", with a number and an address | Jira refused or failed one of the lookups for that item. Reload the page and try again. If it keeps happening, send us the full message. |
| "Nothing matches that search." | Clear the search box and set **Type** to "All types". |
| An item you expect is missing | It may belong to a team-managed project. See [Limits](#limits). |

## Support

Open an issue at https://github.com/Naresh-lokhande/where-used-for-jira/issues. Include the message shown on the page and the type of item you selected. Issues are public, so leave out anything confidential.
