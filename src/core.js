// Reads Jira configuration and cross-references it. `get(path)` returns parsed JSON and is
// injected, so everything in this file runs under `node --test` without Forge.

const API = '/rest/api/3';

/** Every item of a startAt/isLast paginated endpoint. */
export async function paged(get, path) {
  const out = [];
  for (;;) {
    const page = await get(`${path}${path.includes('?') ? '&' : '?'}startAt=${out.length}&maxResults=100`);
    const values = page.values || [];
    out.push(...values);
    if (page.isLast || !values.length || out.length >= (page.total ?? Infinity)) return out;
  }
}

/** Every id from a nextPageToken usage endpoint: { [key]: { values: [{ id }], nextPageToken } }. */
export async function usageIds(get, path, key) {
  const ids = [];
  let token = '';
  do {
    const next = token ? `&nextPageToken=${encodeURIComponent(token)}` : '';
    const page = (await get(`${path}?maxResults=200${next}`))[key] || {};
    ids.push(...(page.values || []).map((v) => v.id));
    token = page.nextPageToken || '';
  } while (token);
  return ids;
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Does this JQL reference the custom field?
 * ponytail: text heuristic, deliberately biased towards reporting a usage (a quoted value equal
 * to the field name counts as a hit). Switch to POST /rest/api/3/jql/parse if that noise matters.
 */
export function mentionsField(jql, { id, name }) {
  const n = escapeRegExp(name);
  const refs = [`cf\\[${id.replace('customfield_', '')}\\]`, `"${n}"`, `'${n}'`];
  // A bare word is only a field reference when an operator, a sort direction or the end follows it.
  if (/^\w+$/.test(name)) refs.push(`\\b${n}\\b(?=\\s*(?:[=!~<>,]|not\\b|in\\b|is\\b|was\\b|changed\\b|asc\\b|desc\\b|$))`);
  return new RegExp(refs.join('|'), 'i').test(jql || '');
}

/** Does this JSON-able value contain the id as a whole token (customfield_1001 must not match customfield_10010)? */
export function mentionsId(value, id) {
  return new RegExp(`${escapeRegExp(id)}(?!\\d)`).test(JSON.stringify(value ?? ''));
}

/** Screen -> screen schemes -> issue type screen schemes -> projects. */
export function screenUsage(screenId, screenSchemes, mappings, schemeProjects) {
  const schemes = screenSchemes
    .map((s) => ({
      id: String(s.id),
      name: s.name,
      operations: Object.entries(s.screens || {}).filter(([, id]) => Number(id) === Number(screenId)).map(([op]) => op),
    }))
    .filter((s) => s.operations.length);
  const schemeIds = new Set(schemes.map((s) => s.id));
  const issueTypeSchemeIds = new Set(
    mappings.filter((m) => schemeIds.has(String(m.screenSchemeId))).map((m) => String(m.issueTypeScreenSchemeId)),
  );
  const projectIds = schemeProjects
    .filter((p) => issueTypeSchemeIds.has(String(p.issueTypeScreenScheme?.id)))
    .flatMap((p) => p.projectIds || []);
  return { schemes, projectIds: [...new Set(projectIds)] };
}

export const TYPES = {
  field: {
    label: 'Custom field',
    list: 'fields',
    detail: (f) =>
      `${f.screensCount ?? 0} screens · ${f.contextsCount ?? 0} contexts` +
      (f.lastUsed?.value ? ` · last used ${f.lastUsed.value.slice(0, 10)}` : ''),
  },
  status: { label: 'Status', list: 'statuses', detail: (s) => ({ TODO: 'To do', IN_PROGRESS: 'In progress', DONE: 'Done' })[s.statusCategory] ?? s.statusCategory ?? '' },
  workflow: {
    label: 'Workflow',
    list: 'workflows',
    detail: (w) => `${w.statuses?.length ?? 0} statuses · ${w.transitions?.length ?? 0} transitions`,
  },
  screen: { label: 'Screen', list: 'screens', detail: (s) => s.description || '' },
};

export function createCatalog(get) {
  const cache = new Map();
  // Each list is fetched once per page load; a failed fetch is dropped so the next call retries.
  const once = (key, load) => {
    if (!cache.has(key)) {
      cache.set(key, (typeof load === 'string' ? paged(get, API + load) : load()).catch((e) => {
        cache.delete(key);
        throw e;
      }));
    }
    return cache.get(key);
  };
  const lists = {
    fields: () => once('fields', '/field/search?type=custom&expand=screensCount,contextsCount,lastUsed'),
    statuses: () => once('statuses', '/statuses/search'),
    workflows: () => once('workflows', '/workflows/search?expand=values.transitions'),
    screens: () => once('screens', '/screens'),
    projects: () => once('projects', '/project/search'),
    workflowSchemes: () => once('workflowSchemes', '/workflowscheme'),
    screenSchemes: () => once('screenSchemes', '/screenscheme'),
    schemeMappings: () => once('schemeMappings', '/issuetypescreenscheme/mapping'),
    // Jira answers 400 without projectId, so ask about every company-managed project, 50 ids a request.
    schemeProjects: () => once('schemeProjects', async () => {
      const ids = (await lists.projects()).filter((p) => p.style !== 'next-gen').map((p) => p.id);
      const out = [];
      for (let i = 0; i < ids.length; i += 50) {
        const query = ids.slice(i, i + 50).map((id) => `projectId=${id}`).join('&');
        out.push(...(await paged(get, `${API}/issuetypescreenscheme/project?${query}`)));
      }
      return out;
    }),
    filters: () => once('filters', '/filter/search?expand=jql,owner&overrideSharePermissions=true'),
  };

  /** id -> display name lookup for a list; unknown ids (e.g. projects the admin cannot browse) show as #id. */
  const namer = async (list, label = (x) => x.name) => {
    const names = new Map((await lists[list]()).map((x) => [String(x.id), label(x)]));
    return (id) => names.get(String(id)) ?? `#${id}`;
  };
  const projectNamer = () => namer('projects', (p) => `${p.name} (${p.key})`);

  const usage = {
    async field(f) {
      const [screens, contexts, mappings, filters, workflows, project] = await Promise.all([
        paged(get, `${API}/field/${f.id}/screens?expand=tab`),
        paged(get, `${API}/field/${f.id}/context`),
        paged(get, `${API}/field/${f.id}/context/projectmapping`),
        lists.filters(),
        lists.workflows(),
        projectNamer(),
      ]);
      const context = new Map(contexts.map((c) => [String(c.id), c.name]));
      return [
        { label: 'Screens', items: screens.map((s) => (s.tab?.name ? `${s.name} (tab: ${s.tab.name})` : s.name)) },
        {
          label: 'Projects (through contexts)',
          items: mappings.map((m) => {
            const via = context.get(String(m.contextId)) ?? 'context';
            return m.isGlobalContext ? `All projects (${via})` : `${project(m.projectId)} (${via})`;
          }),
        },
        {
          label: 'Filters',
          items: filters
            .filter((x) => mentionsField(x.jql, f))
            .map((x) => (x.owner?.displayName ? `${x.name} (owner: ${x.owner.displayName})` : x.name)),
        },
        { label: 'Workflows', items: workflows.filter((w) => mentionsId(w.transitions, f.id)).map((w) => w.name) },
      ];
    },

    async status(s) {
      const [workflowIds, projectIds, workflow, project] = await Promise.all([
        usageIds(get, `${API}/statuses/${s.id}/workflowUsages`, 'workflows'),
        usageIds(get, `${API}/statuses/${s.id}/projectUsages`, 'projects'),
        namer('workflows'),
        projectNamer(),
      ]);
      return [
        { label: 'Workflows', items: workflowIds.map(workflow) },
        { label: 'Projects', items: projectIds.map(project) },
      ];
    },

    async workflow(w) {
      const [schemeIds, projectIds, scheme, project] = await Promise.all([
        usageIds(get, `${API}/workflow/${w.id}/workflowSchemes`, 'workflowSchemes'),
        usageIds(get, `${API}/workflow/${w.id}/projectUsages`, 'projects'),
        namer('workflowSchemes'),
        projectNamer(),
      ]);
      return [
        { label: 'Workflow schemes', items: schemeIds.map(scheme) },
        { label: 'Projects', items: projectIds.map(project) },
      ];
    },

    async screen(s) {
      const [screenSchemes, mappings, schemeProjects, workflows, project] = await Promise.all([
        lists.screenSchemes(),
        lists.schemeMappings(),
        lists.schemeProjects(),
        lists.workflows(),
        projectNamer(),
      ]);
      const { schemes, projectIds } = screenUsage(s.id, screenSchemes, mappings, schemeProjects);
      return [
        { label: 'Screen schemes', items: schemes.map((x) => `${x.name} (${x.operations.join(', ')})`) },
        { label: 'Projects', items: projectIds.map(project) },
        {
          label: 'Workflow transitions',
          items: workflows.flatMap((w) =>
            (w.transitions || [])
              .filter((t) => String(t.transitionScreen?.parameters?.screenId) === String(s.id))
              .map((t) => `${w.name}: ${t.name}`),
          ),
        },
      ];
    },
  };

  return {
    /** Everything searchable. One element type failing (e.g. a 403) does not hide the others. */
    async items() {
      const types = Object.entries(TYPES);
      const results = await Promise.allSettled(types.map(([, t]) => lists[t.list]()));
      const items = [];
      const errors = [];
      results.forEach((r, i) => {
        const [type, t] = types[i];
        if (r.status === 'rejected') errors.push(`${t.label}: ${r.reason.message}`);
        else items.push(...r.value.map((raw) => ({ type, id: String(raw.id), name: raw.name, detail: t.detail(raw) })));
      });
      return { items, errors };
    },
    /** Where one item is used: [{ label, items: [string] }]. */
    usage: (item) => usage[item.type](item),
  };
}
