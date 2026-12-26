import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  DynamicTable,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  Textfield,
} from '@forge/react';
import { requestJira } from '@forge/bridge';
import { createCatalog, TYPES } from '../core';

// Runs as the admin who is looking at the page, so they only ever see what Jira already lets them see.
const catalog = createCatalog(async (path) => {
  const res = await requestJira(path, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${res.status} from ${path.split('?')[0]}`);
  return res.json();
});

const ALL = { label: 'All types', value: 'all' };
const TYPE_OPTIONS = [ALL, ...Object.entries(TYPES).map(([value, t]) => ({ label: t.label, value }))];
const APPEARANCE = { field: 'inprogress', status: 'success', workflow: 'new', screen: 'moved' };
const HEAD = {
  cells: [
    { key: 'type', content: 'Type', isSortable: true, width: 15 },
    { key: 'name', content: 'Name', isSortable: true, width: 40 },
    { key: 'detail', content: 'Details' },
  ],
};

const Usage = ({ selected, onClose }) => (
  <Box padding="space.200" backgroundColor="color.background.neutral">
    <Stack space="space.150">
      <Inline spread="space-between" alignBlock="center">
        <Heading as="h2" size="medium">
          {TYPES[selected.item.type].label}: {selected.item.name}
        </Heading>
        <Button onClick={onClose}>Close</Button>
      </Inline>
      {selected.error && (
        <SectionMessage appearance="error" title="Could not load usage">
          <Text>{selected.error}</Text>
        </SectionMessage>
      )}
      {!selected.groups && !selected.error && <Spinner label="Loading usage" />}
      {selected.groups?.map((group) => (
        <Stack key={group.label} space="space.050">
          <Heading as="h3" size="small">
            {group.label} ({group.items.length})
          </Heading>
          {group.items.length ? group.items.map((text, i) => <Text key={i}>{text}</Text>) : <Text>Not used</Text>}
        </Stack>
      ))}
    </Stack>
  </Box>
);

const App = () => {
  const [data, setData] = useState(null); // { items, errors } once loaded
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ALL);
  const [selected, setSelected] = useState(null); // { item, groups? , error? }

  useEffect(() => {
    catalog.items().then(setData);
  }, []);

  const open = (item) => {
    setSelected({ item });
    // Ignore a result that arrives after the admin has opened something else.
    const settle = (result) => setSelected((now) => (now?.item === item ? { item, ...result } : now));
    catalog.usage(item).then(
      (groups) => settle({ groups }),
      (e) => settle({ error: e.message }),
    );
  };

  const needle = query.trim().toLowerCase();
  const rows = (data?.items || [])
    .filter((item) => (type.value === 'all' || item.type === type.value) && item.name.toLowerCase().includes(needle))
    .map((item) => ({
      key: `${item.type}:${item.id}`,
      cells: [
        { key: item.type, content: <Lozenge appearance={APPEARANCE[item.type]}>{TYPES[item.type].label}</Lozenge> },
        {
          key: item.name.toLowerCase(),
          content: (
            <Button appearance="subtle" spacing="compact" onClick={() => open(item)}>
              {item.name}
            </Button>
          ),
        },
        { key: 'detail', content: <Text>{item.detail}</Text> },
      ],
    }));

  return (
    <Stack space="space.200">
      <Text>Search your Jira configuration, then pick an item to see everything that depends on it.</Text>
      {data?.errors.length > 0 && (
        <SectionMessage appearance="warning" title="Some configuration could not be read">
          {data.errors.map((error) => (
            <Text key={error}>{error}</Text>
          ))}
        </SectionMessage>
      )}
      <Inline space="space.100" alignBlock="center">
        <Box xcss={{ width: '320px' }}>
          <Textfield
            aria-label="Search by name"
            placeholder="Search by name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </Box>
        <Box xcss={{ width: '200px' }}>
          <Select aria-label="Type" options={TYPE_OPTIONS} value={type} onChange={(option) => setType(option || ALL)} />
        </Box>
        {data && <Text>{rows.length} {rows.length === 1 ? 'item' : 'items'}</Text>}
      </Inline>
      {selected && <Usage selected={selected} onClose={() => setSelected(null)} />}
      <DynamicTable
        head={HEAD}
        rows={rows}
        rowsPerPage={25}
        defaultSortKey="name"
        defaultSortOrder="ASC"
        isLoading={!data}
        emptyView={<Text>Nothing matches that search.</Text>}
      />
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
