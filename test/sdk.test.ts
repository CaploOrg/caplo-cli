import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import type { Draft, Entity } from '../src/index.ts';
import {
    batchAnswer,
    DIAGRAM,
    draft,
    DRAFT,
    entity,
    ENTITY,
    me,
    OTHER,
    page,
    relation,
} from './fixtures.ts';
import { mockApi } from './mock-api.ts';
import { API_KEY } from './run.ts';

/** With `CAPLO_CLI`, the tests run against the build, as a script that installs the package. */
const entry = process.env.CAPLO_CLI ? '@caplo-ai/cli' : '../src/index.ts';
const { ApiError, CaploClient } = (await import(entry)) as typeof import('../src/index.ts');

const clientFor = (url: string) =>
    new CaploClient({ apiKey: API_KEY, notify: () => undefined, url });

const apps = (length: number) =>
    Array.from({ length }, (_, index) => ({ name: `App ${index}`, type: 'application' as const }));

describe('a method sends', () => {
    test('nothing, when the operation takes nothing', async t => {
        const api = await mockApi(t, { body: me });
        const { workspace } = await clientFor(api.url).getMe();
        assert.equal(workspace.name, 'Acme');
    });

    test('filters as query parameters', async t => {
        const api = await mockApi(t, { body: page([entity()], null, 1) });
        const { data, total } = await clientFor(api.url).listEntities({
            draft: DRAFT,
            include_total: true,
            limit: 10,
            'property.owner': 'Sales',
            q: undefined,
            type: ['application', 'process'],
        });
        const names: string[] = data.map((row: Entity) => row.name);
        assert.deepEqual(names, ['CRM']);
        assert.equal(total, 1);
        assert.equal(api.requests[0]!.headers['caplo-draft-id'], DRAFT);
        assert.deepEqual(
            [...api.requests[0]!.query],
            [
                ['include_total', 'true'],
                ['limit', '10'],
                ['property.owner', 'Sales'],
                ['type', 'application'],
                ['type', 'process'],
            ]
        );
    });

    test('the id in the path, the target as a header and the rest as the body', async t => {
        const api = await mockApi(t, { body: entity() }, { status: 204 });
        const client = clientFor(api.url);
        await client.updateEntity({ id: ENTITY, main: true, properties: { owner: null } });
        assert.equal(await client.deleteEntity({ draft: DRAFT, id: ENTITY }), undefined);
        const [update, remove] = api.requests;
        assert.equal(update!.id, ENTITY);
        assert.equal(update!.headers['caplo-write-target'], 'main');
        assert.deepEqual(update!.body, { properties: { owner: null } });
        assert.equal(remove!.headers['caplo-draft-id'], DRAFT);
        assert.equal(remove!.headers['caplo-write-target'], undefined);
    });
});

test('all: true reads every page', async t => {
    const api = await mockApi(
        t,
        { body: page([relation()], 'next') },
        { body: page([relation({ id: OTHER })]) }
    );
    const { data } = await clientFor(api.url).listRelations({ all: true, type: 'flows' });
    assert.equal(data.length, 2);
    assert.equal(api.requests[1]!.query.get('cursor'), 'next');
    assert.equal(api.requests[1]!.query.get('type'), 'flows');
});

test('an image comes as bytes', async t => {
    const png = Uint8Array.of(0x89, 0x50, 0x4e, 0x47);
    const api = await mockApi(t, { body: png });
    assert.deepEqual(await clientFor(api.url).getDiagramImage({ id: DIAGRAM, width: 800 }), png);
});

describe('creating many', () => {
    test('is sent in calls of 100, and answered as one', async t => {
        const api = await mockApi(t, { body: draft, status: 201 }, request => ({
            body: batchAnswer(request.body.entities),
        }));
        const client = clientFor(api.url);
        const { id }: Draft = await client.createDraft({ name: 'CMDB sync' });
        const { counts, results } = await client.createEntities({
            draft: id,
            entities: [...apps(149), { name: 'bad', type: 'application' }],
            on_existing: 'merge',
        });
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

    test('throws when a call fails', async t => {
        const api = await mockApi(t, request => ({ body: batchAnswer(request.body.entities) }), {
            body: { error: { code: 'forbidden_error', message: 'No' } },
            status: 403,
        });
        await assert.rejects(
            clientFor(api.url).createEntities({ entities: apps(250), main: true }),
            (error: unknown) => error instanceof ApiError && error.status === 403
        );
        assert.equal(api.requests.length, 2);
    });

    test('refuses a field it does not know', async t => {
        const api = await mockApi(t);
        const params = { entities: apps(1), main: true, onExisting: 'merge' } as const;
        await assert.rejects(clientFor(api.url).createEntities(params), /onExisting/);
        assert.equal(api.requests.length, 0);
    });
});

test('an error of the API has its status and code', async t => {
    const api = await mockApi(t, {
        body: { error: { code: 'not_found_error', message: 'No such entity' } },
        status: 404,
    });
    await assert.rejects(clientFor(api.url).getEntity({ id: ENTITY }), (error: unknown) => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.status, 404);
        assert.equal(error.body.code, 'not_found_error');
        return true;
    });
});

test('a missing id or an empty list never widens a request', async t => {
    const api = await mockApi(t, { body: page([]) });
    const client = clientFor(api.url);
    for (const id of ['', '..', undefined as unknown as string]) {
        await assert.rejects(client.getEntity({ id }), /Not an id/);
    }
    await assert.rejects(client.listEntities({ draft: '' }), /Not an id/);
    await assert.rejects(client.listEntities({ id: [] }), /"id" is an empty list/);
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
    // @ts-expect-error A write names a draft or main.
    await client.updateEntity({ id: ENTITY, name: 'CRM' });
    // @ts-expect-error Not both.
    await client.updateEntity({ draft: DRAFT, id: ENTITY, main: true, name: 'CRM' });
    // @ts-expect-error An operation on one row needs its id.
    await client.getEntity();
    // @ts-expect-error A part of the body is missing.
    await client.putEntityDocument({ id: ENTITY, main: true });
    // @ts-expect-error A read can't write to main.
    await client.listEntities({ main: true });
    // @ts-expect-error There is no such filter.
    await client.listEntities({ kind: 'application' });
    // @ts-expect-error There is no such entity type.
    await client.listEntities({ type: 'app' });
    // @ts-expect-error Drafts have no properties to filter on.
    await client.listDrafts({ 'property.owner': 'Sales' });
    // @ts-expect-error Types do not come in pages.
    await client.listRelationTypes({ all: true });
    // @ts-expect-error A relation has two ends.
    await client.createRelations({ main: true, relations: [{ type: 'flows' }] });
}
