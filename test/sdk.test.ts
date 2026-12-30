import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { Entity, RequestBodies } from '../src/index.ts';
import { batchAnswer, draft, DRAFT, entity, ENTITY, OTHER, page } from './fixtures.ts';
import { mockApi } from './mock-api.ts';
import { API_KEY } from './run.ts';

/** With `CAPLO_CLI`, the tests run against the build, as a script that installs the package. */
const entry = process.env.CAPLO_CLI ? '@caplo-ai/cli' : '../src/index.ts';
const { ApiError, CaploClient, createAll } = (await import(
    entry
)) as typeof import('../src/index.ts');

const clientFor = (url: string) =>
    new CaploClient({ apiKey: API_KEY, notify: () => undefined, url });

test('a script reads every page, with typed rows', async t => {
    const api = await mockApi(
        t,
        { body: page([entity()], 'next') },
        { body: page([entity({ id: OTHER, name: 'ERP' })]) }
    );
    const { data } = await clientFor(api.url).allPages('listEntities', {
        query: [
            ['type', 'application'],
            ['property.owner', 'Sales'],
        ],
    });
    const names: string[] = data.map((row: Entity) => row.name);
    assert.deepEqual(names, ['CRM', 'ERP']);
    assert.equal(api.requests[1]!.query.get('cursor'), 'next');
    assert.equal(api.requests[1]!.query.get('property.owner'), 'Sales');
});

test('a script writes any number of items to a draft', async t => {
    const api = await mockApi(t, { body: draft, status: 201 }, request => ({
        body: batchAnswer(request.body.entities),
    }));
    const client = clientFor(api.url);
    const { id } = await client.json('createDraft', { body: { name: 'CMDB sync' } });
    const items = Array.from({ length: 150 }, (_, index) => ({
        name: index === 149 ? 'bad' : `App ${index}`,
        type: 'application' as const,
    }));
    const { counts, failure, results } = await createAll(client, 'entities', items, 'merge', {
        draft: id,
    });
    assert.equal(failure, undefined);
    assert.deepEqual(counts, { created: 149, error: 1, existing: 0, updated: 0 });
    assert.equal(results.at(-1)!.index, 149);
    assert.deepEqual(
        api.requests
            .slice(1)
            .map(({ body, headers }) => [
                body.entities.length,
                body.on_existing,
                headers['caplo-draft-id'],
            ]),
        [
            [100, 'merge', DRAFT],
            [50, 'merge', DRAFT],
        ]
    );
});

test('an error of the API has its status and code', async t => {
    const api = await mockApi(t, {
        body: { error: { code: 'not_found_error', message: 'No such entity' } },
        status: 404,
    });
    await assert.rejects(clientFor(api.url).json('getEntity', { id: ENTITY }), error => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.status, 404);
        assert.equal(error.body.code, 'not_found_error');
        return true;
    });
});

test('nothing but an id gets into the path', async t => {
    const api = await mockApi(t, { body: page([]) });
    for (const id of ['', '..', 'CRM']) {
        await assert.rejects(clientFor(api.url).json('getEntity', { id }), /Not an id/);
    }
    assert.equal(api.requests.length, 0);
});

test('the package names files that the build makes', { skip: !process.env.CAPLO_CLI }, () => {
    const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
    const { exports } = JSON.parse(read('package.json')) as {
        exports: { '.': Record<string, string> };
    };
    for (const file of Object.values(exports['.'])) {
        assert.match(read(file), /CaploClient/);
    }
});

/** Never called: `npm run typecheck` fails when one of these mistakes is accepted. */
export async function mistakes(client: InstanceType<typeof CaploClient>): Promise<void> {
    const main = { main: true } as const;
    const body: RequestBodies['updateEntity'] = { name: 'CRM' };

    // @ts-expect-error A write names a draft or main.
    await client.json('updateEntity', { body, id: ENTITY });
    // @ts-expect-error Not both.
    await client.json('updateEntity', { ...main, body, draft: DRAFT, id: ENTITY });
    // @ts-expect-error An operation on one row needs its id.
    await client.json('getEntity');
    // @ts-expect-error The body is missing.
    await client.json('updateEntity', { ...main, id: ENTITY });
    // @ts-expect-error A read can't write to main.
    await client.json('listEntities', main);
    // @ts-expect-error There is no such filter.
    await client.json('listEntities', { query: [['kind', 'application']] });
    // @ts-expect-error Drafts have no properties to filter on.
    await client.json('listDrafts', { query: [['property.owner', 'Sales']] });
    // @ts-expect-error There is no such operation.
    await client.json('listReports');
    // @ts-expect-error A delete answers without JSON.
    await client.json('deleteEntity', { ...main, id: ENTITY });
    // @ts-expect-error Types do not come in pages.
    await client.allPages('listEntityTypes');
    // @ts-expect-error There is no such entity type.
    await createAll(client, 'entities', [{ name: 'CRM', type: 'app' }], 'merge', main);
    // @ts-expect-error A relation has two ends.
    await createAll(client, 'relations', [{ type: 'flows' }], 'merge', main);
}
