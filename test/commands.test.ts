import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import {
    batchAnswer,
    diagram,
    DIAGRAM,
    draft,
    DRAFT,
    entity,
    ENTITY,
    me,
    OTHER,
    page,
    relation,
    RELATION,
    USER,
} from './fixtures.ts';
import { mockApi } from './mock-api.ts';
import { caplo, temporaryFile, temporaryFolder } from './run.ts';

describe('reading', () => {
    test('entities list sends every filter', async t => {
        const api = await mockApi(t, { body: page([entity()], null, 1) });
        const result = await caplo(
            [
                ...['entities', 'list', '--type', 'application', '--type', 'process'],
                ...['--search', 'customer portal', '-s', 'CRM', '--id', ENTITY, '--limit', '10'],
                ...['--updated-after', '2026-12-01T00:00:00Z', '--include-deleted'],
                ...['--include-total', '--property', 'source=acme/api?a=b', '--draft', DRAFT],
            ],
            { env: { CAPLO_AI_URL: api.url } }
        );
        assert.equal(result.code, 0, result.stderr);
        const [request] = api.requests;
        assert.deepEqual(
            [...request!.query].sort(),
            [
                ['id', ENTITY],
                ['include_deleted', 'true'],
                ['include_total', 'true'],
                ['limit', '10'],
                ['property.source', 'acme/api?a=b'],
                ['q', 'customer portal'],
                ['q', 'CRM'],
                ['type', 'application'],
                ['type', 'process'],
                ['updated_after', '2026-12-01T00:00:00Z'],
            ].sort()
        );
        assert.equal(request!.headers['caplo-draft-id'], DRAFT);
        assert.equal(result.stdout, `${ENTITY}\tapplication\tCRM\t2026-12-01T10:00:00.000Z\n`);
        assert.equal(result.stderr, '1 in total\n');
    });

    test('--all follows the cursor, and counts only once', async t => {
        const api = await mockApi(
            t,
            { body: page([entity()], 'next-1', 3) },
            { body: page([entity({ name: 'ERP' })], 'next-2') },
            { body: page([entity({ name: 'HR' })]) }
        );
        const result = await caplo(
            ['entities', 'list', '--all', '--include-total', '--type', 'application', '--json'],
            { env: { CAPLO_AI_URL: api.url } }
        );
        const answer = JSON.parse(result.stdout);
        assert.deepEqual(
            answer.data.map((row: { name: string }) => row.name),
            ['CRM', 'ERP', 'HR']
        );
        assert.deepEqual([answer.has_more, answer.next_cursor, answer.total], [false, null, 3]);
        assert.deepEqual(
            api.requests.map(({ query }) => String(query)),
            [
                'include_total=true&type=application&limit=100',
                'type=application&limit=100&cursor=next-1',
                'type=application&limit=100&cursor=next-2',
            ]
        );
    });

    test('a page with more rows says how to go on', async t => {
        const api = await mockApi(t, { body: page([relation()], 'abc') });
        const result = await caplo(['relations', 'list', '--entity', ENTITY, '--from', ENTITY], {
            env: { CAPLO_AI_URL: api.url },
        });
        assert.match(result.stderr, /--all, or --cursor abc/);
        assert.equal(String(api.requests[0]!.query), `entity=${ENTITY}&from=${ENTITY}`);
    });

    for (const [args, operationId, body, expected] of [
        [['whoami'], 'getMe', me, /Acme/],
        [['entities', 'get', ENTITY], 'getEntity', entity(), /owner +Sales/],
        [['relations', 'get', RELATION], 'getRelation', relation(), /orders/],
        [['drafts', 'get', DRAFT], 'getDraft', draft, /CMDB sync/],
        [['drafts', 'list', '--status', 'open'], 'listDrafts', page([draft]), /CMDB sync/],
        [['diagrams', 'list', '--entity', ENTITY], 'listDiagrams', page([diagram]), /Landscape/],
        [
            ['members', 'list', '--id', USER],
            'listMembers',
            page([{ email: 'an@example.com', id: USER, name: null }]),
            /an@example\.com/,
        ],
        [
            ['entity-types', 'list'],
            'listEntityTypes',
            { data: [{ label: 'Goal', layer: 'motivation', properties: [], type: 'goal' }] },
            /goal\tGoal\tmotivation/,
        ],
        [
            ['relation-types', 'list', '--from-type', 'goal', '--to-type', 'goal'],
            'listRelationTypes',
            { data: [{ label: 'Flow', properties: [], storage_direction: 'reversed', type: 'x' }] },
            /reversed/,
        ],
    ] as const) {
        test(`${args.slice(0, 2).join(' ')} prints text, and JSON with --json`, async t => {
            const api = await mockApi(t, { body });
            const env = { CAPLO_AI_URL: api.url };
            const text = await caplo([...args], { env });
            assert.equal(text.code, 0, text.stderr);
            assert.match(text.stdout, expected);
            const json = await caplo([...args, '--json'], { env });
            assert.deepEqual(JSON.parse(json.stdout), body);
            assert.equal(api.requests[0]!.operationId, operationId);
        });
    }

    test('names can not send control codes to the terminal', async t => {
        const name = 'CRM\u001b[2J\ttab\nline';
        const api = await mockApi(t, { body: page([entity({ name })]) });
        const result = await caplo(['entities', 'list'], { env: { CAPLO_AI_URL: api.url } });
        assert.equal(result.stdout.split('\t')[2], 'CRM[2J tab line');
        assert.equal(result.stdout.split('\n').length, 2);
    });

    test('diagrams image saves the PNG as it is', async t => {
        const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 255, 10, 13]);
        const api = await mockApi(t, { body: png });
        const file = join(temporaryFolder(t), 'diagram.png');
        const env = { CAPLO_AI_URL: api.url };
        const args = ['diagrams', 'image', DIAGRAM, '--width', '800'];
        const result = await caplo([...args, '--file', file], { env });
        assert.equal(result.code, 0, result.stderr);
        assert.deepEqual(new Uint8Array(readFileSync(file)), png);
        assert.equal(String(api.requests[0]!.query), 'width=800');
    });
});

describe('creating', () => {
    test('one entity from flags', async t => {
        const api = await mockApi(t, ({ body }) => ({ body: batchAnswer(body.entities) }));
        const result = await caplo(
            [
                ...['entities', 'create', '--main', '--type', 'application', '--name', 'CRM'],
                ...['--property', 'owner=a=b', '--property-json', 'users=12'],
                ...['--on-existing', 'merge'],
            ],
            { env: { CAPLO_AI_URL: api.url } }
        );
        assert.equal(result.code, 0, result.stderr);
        assert.deepEqual(api.requests[0]!.body, {
            entities: [
                { name: 'CRM', properties: { owner: 'a=b', users: 12 }, type: 'application' },
            ],
            on_existing: 'merge',
        });
        assert.equal(api.requests[0]!.headers['caplo-write-target'], 'main');
        assert.match(result.stdout, /^created\t/);
        assert.match(result.stderr, /1 created, 0 updated, 0 existing, 0 failed/);
    });

    test('one relation from flags, by id and by type:name', async t => {
        const api = await mockApi(t, ({ body }) => ({ body: batchAnswer(body.relations) }));
        const result = await caplo(
            [
                ...['relations', 'create', '--draft', DRAFT, '--type', 'flows'],
                ...['--from', ENTITY, '--to', 'application:ERP: core'],
            ],
            { env: { CAPLO_AI_URL: api.url } }
        );
        assert.equal(result.code, 0, result.stderr);
        assert.deepEqual(api.requests[0]!.body, {
            relations: [
                { from: ENTITY, to: { name: 'ERP: core', type: 'application' }, type: 'flows' },
            ],
        });
        assert.equal(api.requests[0]!.headers['caplo-draft-id'], DRAFT);
    });

    const items = (count: number, bad = -1) =>
        Array.from({ length: count }, (_, index) => ({
            name: index === bad ? 'bad' : `App ${index}`,
            type: 'application',
        }));

    test('a large file goes in calls of 100, and a failed item fails the command', async t => {
        const api = await mockApi(t, ({ body }) => ({ body: batchAnswer(body.entities) }));
        const result = await caplo(
            ['entities', 'create', '--draft', DRAFT, '--file', '-', '--json'],
            {
                env: { CAPLO_AI_URL: api.url },
                input: JSON.stringify({ entities: items(250, 120), on_existing: 'merge' }),
            }
        );
        assert.equal(result.code, 1);
        assert.deepEqual(
            api.requests.map(({ body }) => [body.entities.length, body.on_existing]),
            [
                [100, 'merge'],
                [100, 'merge'],
                [50, 'merge'],
            ]
        );
        const answer = JSON.parse(result.stdout);
        assert.deepEqual(answer.counts, { created: 249, error: 1, existing: 0, updated: 0 });
        assert.deepEqual(
            answer.results.map(({ index }: { index: number }) => index),
            items(250).map((_, index) => index)
        );
        assert.equal(answer.results[120].status, 'error');
    });

    test('when a later call fails, the results so far are printed', async t => {
        const api = await mockApi(t, ({ body }) => ({ body: batchAnswer(body.entities) }), {
            body: { error: { code: 'draft_closed', message: 'Closed.' } },
            status: 409,
        });
        const file = temporaryFile(t, 'entities.json', JSON.stringify(items(150)));
        const result = await caplo(['entities', 'create', '--draft', DRAFT, '--file', file], {
            env: { CAPLO_AI_URL: api.url },
        });
        assert.equal(result.code, 1);
        assert.equal(result.stdout.trimEnd().split('\n').length, 100);
        assert.match(result.stderr, /Stopped after 100 of 150/);
        assert.match(result.stderr, /Closed\. \(draft_closed, HTTP 409\)/);
    });

    test('a permission that is missing for a later call exits with 4', async t => {
        const api = await mockApi(t, ({ body }) => ({ body: batchAnswer(body.entities) }), {
            body: { error: { code: 'forbidden_error', message: 'Not allowed.' } },
            status: 403,
        });
        const file = temporaryFile(t, 'entities.json', JSON.stringify(items(150, 5)));
        const result = await caplo(['entities', 'create', '--main', '--file', file], {
            env: { CAPLO_AI_URL: api.url },
        });
        assert.equal(result.code, 4);
        assert.match(result.stderr, /Stopped after 100 of 150/);
    });

    test('an empty file is nothing to do', async t => {
        const api = await mockApi(t);
        const result = await caplo(['relations', 'create', '--main', '--file', '-'], {
            env: { CAPLO_AI_URL: api.url },
            input: '[]',
        });
        assert.equal(result.code, 0, result.stderr);
        assert.equal(api.requests.length, 0);
    });

    test('drafts create', async t => {
        const api = await mockApi(t, { body: draft, status: 201 });
        const result = await caplo(['drafts', 'create', '--name', 'CMDB sync', '--private'], {
            env: { CAPLO_AI_URL: api.url },
        });
        assert.equal(result.code, 0, result.stderr);
        assert.deepEqual(api.requests[0]!.body, { is_private: true, name: 'CMDB sync' });
        assert.match(result.stdout, /url +https:/);
    });
});

describe('changing', () => {
    test('entities update merges properties, and null removes one', async t => {
        const api = await mockApi(t, { body: entity() });
        const result = await caplo(
            [
                ...['entities', 'update', ENTITY, '--main', '--name', 'CRM 2'],
                ...['--property', 'note=', '--property-json', 'owner=null'],
            ],
            { env: { CAPLO_AI_URL: api.url } }
        );
        assert.equal(result.code, 0, result.stderr);
        assert.equal(api.requests[0]!.id, ENTITY);
        assert.deepEqual(api.requests[0]!.body, {
            name: 'CRM 2',
            properties: { note: '', owner: null },
        });
    });

    test('relations update reads a file', async t => {
        const api = await mockApi(t, { body: relation() });
        const result = await caplo(['relations', 'update', RELATION, '--main', '--file', '-'], {
            env: { CAPLO_AI_URL: api.url },
            input: '{"name":"invoices"}',
        });
        assert.equal(result.code, 0, result.stderr);
        assert.deepEqual(api.requests[0]!.body, { name: 'invoices' });
    });

    for (const [args, operationId] of [
        [['entities', 'delete', ENTITY], 'deleteEntity'],
        [['relations', 'delete', RELATION], 'deleteRelation'],
        [['documents', 'delete', ENTITY], 'deleteEntityDocument'],
        [['bpmn', 'delete', ENTITY], 'deleteBpmnDiagram'],
    ] as const) {
        test(`${args.slice(0, 2).join(' ')} needs a target`, async t => {
            const api = await mockApi(t, { status: 204 });
            const env = { CAPLO_AI_URL: api.url };
            const without = await caplo([...args], { env });
            assert.equal(without.code, 2);
            assert.match(without.stderr, /--draft <id>, or --main/);
            const both = await caplo([...args, '--main', '--draft', DRAFT], { env });
            assert.equal(both.code, 2);
            assert.equal(api.requests.length, 0);
            const result = await caplo([...args, '--draft', DRAFT], { env });
            assert.equal(result.code, 0, result.stderr);
            assert.equal(api.requests[0]!.operationId, operationId);
        });
    }

    test('drafts delete does not go ahead unasked', async t => {
        const api = await mockApi(t, { status: 204 });
        const env = { CAPLO_AI_URL: api.url };
        const unasked = await caplo(['drafts', 'delete', DRAFT], { env });
        assert.equal(unasked.code, 2);
        assert.equal(api.requests.length, 0);
        const result = await caplo(['drafts', 'delete', DRAFT, '--yes'], { env });
        assert.equal(result.code, 0, result.stderr);
        assert.equal(api.requests[0]!.operationId, 'deleteDraft');
    });
});

describe('documents and BPMN', () => {
    const markdown = '# CRM\r\n\nÜber *uns* 🙂\n\n';

    test('documents get gives the Markdown back byte for byte', async t => {
        const body = { entity_id: ENTITY, markdown, url: 'https://app.caplo.ai/x', version: 3 };
        const api = await mockApi(t, { body });
        const env = { CAPLO_AI_URL: api.url };
        const piped = await caplo(['documents', 'get', ENTITY], { env });
        assert.equal(piped.stdout, markdown);
        const file = join(temporaryFolder(t), 'page.md');
        await caplo(['documents', 'get', ENTITY, '--file', file], { env });
        assert.equal(readFileSync(file, 'utf8'), markdown);
    });

    test('documents put sends the file and the expected version', async t => {
        const body = { entity_id: ENTITY, url: 'https://app.caplo.ai/x', version: 4 };
        const api = await mockApi(t, { body });
        const file = temporaryFile(t, 'page.md', markdown);
        const result = await caplo(
            ['documents', 'put', ENTITY, '--main', '--file', file, '--expected-version', '3'],
            { env: { CAPLO_AI_URL: api.url } }
        );
        assert.equal(result.code, 0, result.stderr);
        assert.deepEqual(api.requests[0]!.body, { expected_version: 3, markdown });
    });

    test('documents put refuses a file that is not UTF-8', async t => {
        const api = await mockApi(t);
        const file = temporaryFile(t, 'page.md', Uint8Array.from([0x63, 0xe9, 0x21]));
        const result = await caplo(['documents', 'put', ENTITY, '--main', '--file', file], {
            env: { CAPLO_AI_URL: api.url },
        });
        assert.equal(result.code, 1);
        assert.match(result.stderr, /not UTF-8/);
        assert.equal(api.requests.length, 0);
    });

    const bpmn = {
        entity_bindings: [
            { bpmn_element_id: 'Task_1', entity_id: OTHER, name: 'Sales', type: 'businessActor' },
        ],
        entity_id: ENTITY,
        xml: '<definitions/>',
    };

    test('what bpmn get --json prints goes back into bpmn put --file', async t => {
        const api = await mockApi(t, { body: bpmn });
        const env = { CAPLO_AI_URL: api.url };
        const saved = await caplo(['bpmn', 'get', ENTITY, '--json'], { env });
        const result = await caplo(['bpmn', 'put', ENTITY, '--draft', DRAFT, '--file', '-'], {
            env,
            input: saved.stdout,
        });
        assert.equal(result.code, 0, result.stderr);
        const { entity_id: _entityId, ...body } = bpmn;
        assert.deepEqual(api.requests[1]!.body, body);
    });

    test('bpmn get says that the XML leaves out the links', async t => {
        const api = await mockApi(t, { body: bpmn });
        const result = await caplo(['bpmn', 'get', ENTITY], { env: { CAPLO_AI_URL: api.url } });
        assert.equal(result.stdout, bpmn.xml);
        assert.match(result.stderr, /Entity links left out: 1/);
    });

    test('bpmn put --xml never removes links silently', async t => {
        const api = await mockApi(t, { body: { ...bpmn, entity_bindings: [] } });
        const env = { CAPLO_AI_URL: api.url };
        const args = ['bpmn', 'put', ENTITY, '--main', '--xml', '-'];
        const silent = await caplo(args, { env, input: bpmn.xml });
        assert.equal(silent.code, 2);
        assert.match(silent.stderr, /--no-bindings/);
        assert.equal(api.requests.length, 0);

        const bindings = temporaryFile(t, 'links.json', JSON.stringify(bpmn.entity_bindings));
        await caplo([...args, '--bindings', bindings], { env, input: bpmn.xml });
        await caplo([...args, '--no-bindings'], { env, input: bpmn.xml });
        assert.deepEqual(
            api.requests.map(({ body }) => body),
            [
                { entity_bindings: bpmn.entity_bindings, xml: bpmn.xml },
                { entity_bindings: [], xml: bpmn.xml },
            ]
        );
    });
});

describe('usage errors stop before any request', () => {
    for (const [args, message] of [
        [['entities', 'get', '../drafts'], /Not an id/],
        [['entities', 'list', '--draft', 'x'], /Not an id/],
        [['entities', 'create', '--main', '--name', 'CRM'], /--type and --name/],
        [['entities', 'create', '--main', '--file', 'x.json', '--name', 'CRM'], /--name/],
        [['entities', 'update', ENTITY, '--main'], /Nothing to change/],
        [['entities', 'update', ENTITY, '--main', '--property', 'owner'], /key=value/],
        [['entities', 'update', ENTITY, '--main', '--property-json', 'a=b'], /not valid JSON/],
        [
            ['entities', 'update', ENTITY, '--main', '--property', 'a=1', '--property', 'a=2'],
            /given twice/,
        ],
        [
            ['relations', 'create', '--main', '--type', 'flows', '--from', 'CRM', '--to', 'x'],
            /type:name/,
        ],
        [['documents', 'get', ENTITY, '--json', '--file', 'nope.md'], /--json/],
        [
            ['documents', 'put', ENTITY, '--main', '--file', '-', '--expected-version', '0'],
            /positive/,
        ],
        [['drafts', 'list', '--status', 'closed'], /open, published/],
        [['entities', 'lst'], /list/],
    ] as const) {
        test(args.join(' '), async t => {
            const api = await mockApi(t);
            const result = await caplo([...args], { env: { CAPLO_AI_URL: api.url } });
            assert.equal(result.code, 2, result.stderr);
            assert.match(result.stderr, message);
            assert.equal(result.stdout, '');
            assert.equal(api.requests.length, 0);
            assert.equal(existsSync('nope.md'), false);
        });
    }
});
