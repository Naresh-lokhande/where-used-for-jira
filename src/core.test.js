import assert from 'node:assert/strict';
import test from 'node:test';
import { createCatalog, mentionsField, mentionsId, paged, screenUsage, usageIds } from './core.js';

// A fake Jira: pathname -> JSON, or a function of the query string. Pages hold 2 items so paging is exercised.
const site = (routes) => {
  const calls = [];
  const get = async (path) => {
    const url = new URL(path, 'http://jira');
    calls.push(url.pathname);
    const hit = routes[url.pathname];
    if (hit === undefined) throw new Error(`404 from ${url.pathname}`);
    return typeof hit === 'function' ? hit(url.searchParams) : hit;
  };
  return Object.assign(get, { calls });
};
const pages = (values) => (q) => {
  const start = Number(q.get('startAt'));
  const slice = values.slice(start, start + 2);
  return { values: slice, isLast: start + slice.length >= values.length };
};

test('paged walks every page and keeps the caller query string', async () => {
  const seen = [];
  const get = site({ '/x': (q) => (seen.push(q.get('type')), pages([1, 2, 3, 4, 5])(q)) });
  assert.deepEqual(await paged(get, '/x?type=custom'), [1, 2, 3, 4, 5]);
  assert.deepEqual(seen, ['custom', 'custom', 'custom']);
  assert.deepEqual(await paged(site({ '/none': { values: [] } }), '/none'), []);
});

test('usageIds follows nextPageToken', async () => {
  const get = site({
    '/u': (q) => ({
      projects: q.get('nextPageToken') === 't2' ? { values: [{ id: '3' }] } : { values: [{ id: '1' }, { id: '2' }], nextPageToken: 't2' },
    }),
  });
  assert.deepEqual(await usageIds(get, '/u', 'projects'), ['1', '2', '3']);
});

test('mentionsField', () => {
  const sp = { id: 'customfield_10010', name: 'Story Points' };
  const team = { id: 'customfield_10020', name: 'Team' };
  assert.ok(mentionsField('project = A AND "story points" > 3', sp));
  assert.ok(mentionsField('cf[10010] is not EMPTY', sp));
  assert.ok(mentionsField('project = A ORDER BY Team DESC', team));
  assert.ok(mentionsField('Team in (a, b)', team));
  assert.ok(mentionsField('project = A ORDER BY rank, team', team));
  assert.ok(!mentionsField('cf[100100] = 1', sp), 'longer id');
  assert.ok(!mentionsField('summary ~ "the team shipped"', team), 'word inside a value');
  assert.ok(!mentionsField('labels = team-a', team), 'prefix of a value');
  assert.ok(!mentionsField(undefined, team));
  assert.ok(mentionsField('"Cost (USD)" > 1', { id: 'customfield_1', name: 'Cost (USD)' }), 'regex characters in the name');
});

test('mentionsId needs a whole id', () => {
  const rule = [{ validators: [{ parameters: { fieldKey: 'customfield_10010' } }] }];
  assert.ok(mentionsId(rule, 'customfield_10010'));
  assert.ok(!mentionsId(rule, 'customfield_1001'));
  assert.ok(!mentionsId(undefined, 'customfield_1001'));
});

const SCREEN_SCHEMES = [
  { id: 1, name: 'Default scheme', screens: { default: 7, edit: 7, create: 8 } },
  { id: 2, name: 'Bug scheme', screens: { default: 8 } },
];
const MAPPINGS = [
  { issueTypeScreenSchemeId: '100', screenSchemeId: '1' },
  { issueTypeScreenSchemeId: '200', screenSchemeId: '2' },
];
const SCHEME_PROJECTS = [
  { issueTypeScreenScheme: { id: '100' }, projectIds: ['10', '11'] },
  { issueTypeScreenScheme: { id: '200' }, projectIds: ['11', '12'] },
];

test('screenUsage follows schemes to projects', () => {
  assert.deepEqual(screenUsage(7, SCREEN_SCHEMES, MAPPINGS, SCHEME_PROJECTS), {
    schemes: [{ id: '1', name: 'Default scheme', operations: ['default', 'edit'] }],
    projectIds: ['10', '11'],
  });
  assert.deepEqual(screenUsage('8', SCREEN_SCHEMES, MAPPINGS, SCHEME_PROJECTS).projectIds, ['10', '11', '12']);
  assert.deepEqual(screenUsage(99, SCREEN_SCHEMES, MAPPINGS, SCHEME_PROJECTS), { schemes: [], projectIds: [] });
});

const WORKFLOWS = [
  {
    id: 'wf-1',
    name: 'Software flow',
    statuses: [{}, {}],
    transitions: [
      { name: 'Start', transitionScreen: { ruleKey: 'system:transition-screen', parameters: { screenId: '7' } } },
      { name: 'Done', validators: [{ ruleKey: 'system:validate-field-value', parameters: { fieldKey: 'customfield_10010' } }] },
    ],
  },
  { id: 'wf-2', name: 'Plain flow', statuses: [], transitions: [{ name: 'Go' }] },
];
const ROUTES = {
  '/rest/api/3/field/search': pages([
    { id: 'customfield_10010', name: 'Story Points', screensCount: 2, contextsCount: 1, lastUsed: { type: 'TRACKED', value: '2026-11-02T10:00:00.000+0000' } },
    { id: 'customfield_10020', name: 'Team' },
  ]),
  '/rest/api/3/statuses/search': pages([{ id: '3', name: 'In Progress', statusCategory: 'IN_PROGRESS' }]),
  '/rest/api/3/workflows/search': pages(WORKFLOWS),
  '/rest/api/3/screens': pages([{ id: 7, name: 'Resolve screen', description: 'Shown on resolve' }]),
  '/rest/api/3/project/search': pages([{ id: '10', key: 'APP', name: 'App' }, { id: '11', key: 'OPS', name: 'Ops' }]),
  '/rest/api/3/workflowscheme': pages([{ id: 500, name: 'Software scheme' }]),
  '/rest/api/3/screenscheme': pages(SCREEN_SCHEMES),
  '/rest/api/3/issuetypescreenscheme/mapping': pages(MAPPINGS),
  // Like Jira, refuse the call unless it names the projects.
  '/rest/api/3/issuetypescreenscheme/project': (q) => {
    assert.deepEqual(q.getAll('projectId'), ['10', '11']);
    return pages(SCHEME_PROJECTS)(q);
  },
  '/rest/api/3/filter/search': pages([
    { id: '1', name: 'Big stories', jql: '"Story Points" > 8', owner: { displayName: 'Ada' } },
    { id: '2', name: 'Open bugs', jql: 'type = Bug' },
    { id: '3', name: 'By points', jql: 'project = APP ORDER BY cf[10010]' },
  ]),
  '/rest/api/3/field/customfield_10010/screens': pages([{ id: 7, name: 'Resolve screen', tab: { name: 'Field Tab' } }, { id: 8, name: 'Bug screen' }]),
  '/rest/api/3/field/customfield_10010/context': pages([{ id: '900', name: 'Default context' }, { id: '901', name: 'Ops only' }]),
  '/rest/api/3/field/customfield_10010/context/projectmapping': pages([
    { contextId: '900', isGlobalContext: true },
    { contextId: '901', projectId: '11' },
    { contextId: '901', projectId: '77' },
  ]),
  '/rest/api/3/statuses/3/workflowUsages': { workflows: { values: [{ id: 'wf-1' }] } },
  '/rest/api/3/statuses/3/projectUsages': { projects: { values: [{ id: '10' }] } },
  '/rest/api/3/workflow/wf-1/workflowSchemes': { workflowSchemes: { values: [{ id: '500' }] } },
  '/rest/api/3/workflow/wf-1/projectUsages': { projects: { values: [] } },
};
const pick = (items, type, name) => items.find((i) => i.type === type && i.name === name);

test('catalog lists every element type and resolves usage to names', async () => {
  const get = site(ROUTES);
  const catalog = createCatalog(get);
  const { items, errors } = await catalog.items();
  assert.deepEqual(errors, []);
  assert.deepEqual(
    items.map((i) => `${i.type}:${i.id}:${i.detail}`),
    [
      'field:customfield_10010:2 screens · 1 contexts · last used 2026-11-02',
      'field:customfield_10020:0 screens · 0 contexts',
      'status:3:In progress',
      'workflow:wf-1:2 statuses · 2 transitions',
      'workflow:wf-2:0 statuses · 1 transitions',
      'screen:7:Shown on resolve',
    ],
  );

  assert.deepEqual(await catalog.usage(pick(items, 'field', 'Story Points')), [
    { label: 'Screens', items: ['Resolve screen (tab: Field Tab)', 'Bug screen'] },
    { label: 'Projects (through contexts)', items: ['All projects (Default context)', 'Ops (OPS) (Ops only)', '#77 (Ops only)'] },
    { label: 'Filters', items: ['Big stories (owner: Ada)', 'By points'] },
    { label: 'Workflows', items: ['Software flow'] },
  ]);
  assert.deepEqual(await catalog.usage(pick(items, 'status', 'In Progress')), [
    { label: 'Workflows', items: ['Software flow'] },
    { label: 'Projects', items: ['App (APP)'] },
  ]);
  assert.deepEqual(await catalog.usage(pick(items, 'workflow', 'Software flow')), [
    { label: 'Workflow schemes', items: ['Software scheme'] },
    { label: 'Projects', items: [] },
  ]);
  assert.deepEqual(await catalog.usage(pick(items, 'screen', 'Resolve screen')), [
    { label: 'Screen schemes', items: ['Default scheme (default, edit)'] },
    { label: 'Projects', items: ['App (APP)', 'Ops (OPS)'] },
    { label: 'Workflow transitions', items: ['Software flow: Start'] },
  ]);

  // Shared lists are fetched once however many usages were opened (1 page of 2 workflows, so 1 call).
  assert.equal(get.calls.filter((p) => p === '/rest/api/3/workflows/search').length, 1);
});

test('one failing element type is reported and the rest still load; a failed list is retried', async () => {
  const routes = { ...ROUTES };
  delete routes['/rest/api/3/screens'];
  const catalog = createCatalog(site(routes));
  const first = await catalog.items();
  assert.deepEqual(first.errors, ['Screen: 404 from /rest/api/3/screens']);
  assert.equal(first.items.filter((i) => i.type === 'field').length, 2);

  routes['/rest/api/3/screens'] = ROUTES['/rest/api/3/screens'];
  const second = await catalog.items();
  assert.deepEqual(second.errors, []);
  assert.equal(second.items.filter((i) => i.type === 'screen').length, 1);
});
