import assert from 'node:assert/strict';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { batchAnswer, entity, ENTITY, me, page } from './fixtures.ts';
import { mockApi } from './mock-api.ts';
import { API_KEY, caplo, temporaryFolder } from './run.ts';

const failure = (status: number, code: string, headers: Record<string, string> = {}) => ({
    body: { error: { code, message: `${code}.` } },
    headers,
    status,
});

describe('requests', () => {
    test('carry the key and the version of the CLI', async t => {
        const api = await mockApi(t, { body: me });
        await caplo(['whoami'], { env: { CAPLO_AI_URL: `${api.url}/api/v1` } });
        const { authorization, 'user-agent': agent } = api.requests[0]!.headers;
        assert.equal(authorization, `Bearer ${API_KEY}`);
        assert.match(agent!, /^caplo-cli\/\d+\.\d+\.\d+$/);
    });

    test('a write waits for the rate limit and goes again', async t => {
        const api = await mockApi(
            t,
            failure(429, 'rate_limit_error', { 'Retry-After': '0' }),
            ({ body }) => ({ body: batchAnswer(body.entities) })
        );
        const result = await caplo(
            ['entities', 'create', '--main', '--type', 'goal', '--name', 'Grow'],
            { env: { CAPLO_AI_URL: api.url } }
        );
        assert.equal(result.code, 0, result.stderr);
        assert.equal(api.requests.length, 2);
        assert.match(result.stderr, /Rate limit reached/);
    });

    test('a read is repeated after an outage, a write is not', async t => {
        const outage = failure(503, 'service_unavailable', { 'Retry-After': '0' });
        const read = await mockApi(t, outage, { body: page([]) });
        assert.equal(
            (await caplo(['entities', 'list'], { env: { CAPLO_AI_URL: read.url } })).code,
            0
        );
        assert.equal(read.requests.length, 2);

        const write = await mockApi(t, outage);
        const result = await caplo(['drafts', 'create', '--name', 'x'], {
            env: { CAPLO_AI_URL: write.url },
        });
        assert.equal(result.code, 1);
        assert.equal(write.requests.length, 1);
    });

    test('repeating ends', async t => {
        const api = await mockApi(t, failure(429, 'rate_limit_error', { 'Retry-After': '0' }));
        const result = await caplo(['entities', 'list'], { env: { CAPLO_AI_URL: api.url } });
        assert.equal(result.code, 1);
        assert.equal(api.requests.length, 4);
    });

    test('a redirect is not followed', async t => {
        const elsewhere = await mockApi(t, { body: me });
        const api = await mockApi(t, {
            headers: { Location: `${elsewhere.url}/api/v1/entities/${ENTITY}` },
            status: 302,
        });
        const result = await caplo(['entities', 'update', ENTITY, '--main', '--name', 'CRM'], {
            env: { CAPLO_AI_URL: api.url },
        });
        assert.equal(result.code, 1);
        assert.match(result.stderr, /redirect/);
        assert.equal(elsewhere.requests.length, 0);
    });
});

describe('errors', () => {
    const details = [
        { code: 'too_big', message: 'Too big', path: 'query.limit' },
        { code: 'invalid', message: 'Invalid cursor', path: 'query.cursor' },
    ];
    const invalid = {
        body: { error: { code: 'validation_error', details, message: 'Invalid query' } },
        status: 400,
    };

    test('are readable, with every problem', async t => {
        const api = await mockApi(t, invalid);
        const result = await caplo(['entities', 'list'], { env: { CAPLO_AI_URL: api.url } });
        assert.equal(result.code, 1);
        assert.equal(result.stdout, '');
        assert.equal(
            result.stderr,
            'Error: Invalid query (validation_error, HTTP 400)\n  query.limit: Too big\n  query.cursor: Invalid cursor\n'
        );
    });

    test('keep the shape of the API with --json', async t => {
        const api = await mockApi(t, invalid);
        const result = await caplo(['entities', 'list', '--json'], {
            env: { CAPLO_AI_URL: api.url },
        });
        assert.deepEqual(JSON.parse(result.stderr), { status: 400, ...invalid.body });
    });

    test('a page from a proxy is not taken for an answer', async t => {
        const server = createServer((_request, response) =>
            response.writeHead(403, 'Forbidden').end('<html>Blocked by proxy</html>')
        );
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        t.after(() => server.close());
        const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        const result = await caplo(['whoami'], { env: { CAPLO_AI_URL: url } });
        assert.equal(result.code, 1);
        assert.equal(result.stderr, 'Error: Forbidden (unexpected_response, HTTP 403)\n');
    });

    test('a key the API refuses exits with 3, a missing permission with 4', async t => {
        const run = async (status: number, code: string, args: string[]) => {
            const api = await mockApi(t, failure(status, code));
            return caplo(args, { env: { CAPLO_AI_URL: api.url } });
        };
        const write = ['entities', 'update', ENTITY, '--main', '--name', 'CRM'];
        for (const args of [['whoami'], write, [...write, '--json']]) {
            assert.equal((await run(401, 'auth_error', args)).code, 3);
            assert.equal((await run(403, 'forbidden_error', args)).code, 4);
            assert.equal((await run(404, 'not_found_error', args)).code, 1);
        }
    });

    test('an address nobody answers on is named', async () => {
        const result = await caplo(['drafts', 'create', '--name', 'x'], {
            env: { CAPLO_AI_URL: 'http://127.0.0.1:1' },
        });
        assert.equal(result.code, 1);
        assert.match(result.stderr, /Could not reach http:\/\/127\.0\.0\.1:1: .+/);
    });
});

describe('login', () => {
    test('saves the key for this user only, and the next command uses it', async t => {
        const api = await mockApi(t, { body: me }, { body: me }, { body: entity() });
        const env = {
            CAPLO_AI_API_KEY: undefined,
            CAPLO_AI_URL: api.url,
            XDG_CONFIG_HOME: temporaryFolder(t),
        };
        const login = await caplo(['login'], { env, input: `${API_KEY}\n` });
        assert.equal(login.code, 0, login.stderr);
        assert.match(login.stderr, /Logged in to workspace Acme with key "CI"/);
        assert.ok(!`${login.stdout}${login.stderr}`.includes(API_KEY));

        const file = join(env.XDG_CONFIG_HOME, 'caplo-ai', 'config.json');
        assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), {
            apiKey: API_KEY,
            url: api.url,
        });
        if (process.platform !== 'win32') {
            assert.equal(statSync(file).mode & 0o777, 0o600);
        }

        // Without CAPLO_AI_URL: the saved address goes with the saved key.
        const whoami = await caplo(['whoami'], { env: { ...env, CAPLO_AI_URL: undefined } });
        assert.equal(whoami.code, 0, whoami.stderr);
        assert.equal(api.requests[1]!.headers.authorization, `Bearer ${API_KEY}`);

        assert.equal((await caplo(['logout'], { env })).code, 0);
        const after = await caplo(['whoami'], { env });
        assert.equal(after.code, 3);
        assert.match(after.stderr, /caplo login/);
    });

    test('does not save a key the API refuses', async t => {
        const api = await mockApi(t, failure(401, 'auth_error'));
        const env = {
            CAPLO_AI_API_KEY: undefined,
            CAPLO_AI_URL: api.url,
            XDG_CONFIG_HOME: temporaryFolder(t),
        };
        assert.equal((await caplo(['login'], { env, input: API_KEY })).code, 3);
        assert.match((await caplo(['whoami'], { env })).stderr, /No API key/);
    });

    test('a saved key goes only to the address it was saved for', async t => {
        const api = await mockApi(t, { body: me });
        const other = await mockApi(t, { body: me });
        const env = { CAPLO_AI_API_KEY: undefined, XDG_CONFIG_HOME: temporaryFolder(t) };
        await caplo(['login'], { env: { ...env, CAPLO_AI_URL: api.url }, input: API_KEY });
        const result = await caplo(['whoami'], { env: { ...env, CAPLO_AI_URL: other.url } });
        assert.equal(result.code, 3);
        assert.match(result.stderr, /saved API key is for/);
        assert.equal(other.requests.length, 0);
    });

    test('CAPLO_API_KEY is not used, and the message says so', async t => {
        const api = await mockApi(t, { body: me });
        const result = await caplo(['whoami'], {
            env: { CAPLO_AI_API_KEY: undefined, CAPLO_AI_URL: api.url, CAPLO_API_KEY: API_KEY },
        });
        assert.equal(result.code, 3);
        assert.match(result.stderr, /CAPLO_API_KEY is set, but this CLI does not read it/);
        assert.equal(api.requests.length, 0);
    });

    test('a wrong key, address or file is reported without repeating the key', async t => {
        const key = await caplo(['whoami'], { env: { CAPLO_AI_API_KEY: 'sk-secret' } });
        assert.equal(key.code, 3);
        assert.ok(!key.stderr.includes('sk-secret'));

        const http = await caplo(['whoami'], { env: { CAPLO_AI_URL: 'http://caplo.example' } });
        assert.equal(http.code, 2);
        assert.match(http.stderr, /https/);

        const env = { CAPLO_AI_API_KEY: undefined, XDG_CONFIG_HOME: temporaryFolder(t) };
        const api = await mockApi(t, { body: me });
        await caplo(['login'], { env: { ...env, CAPLO_AI_URL: api.url }, input: API_KEY });
        const file = join(env.XDG_CONFIG_HOME, 'caplo-ai', 'config.json');
        writeFileSync(file, `{"apiKey": "${API_KEY}"`);
        const damaged = await caplo(['whoami'], { env });
        assert.equal(damaged.code, 3);
        assert.match(damaged.stderr, /damaged/);
        assert.ok(!damaged.stderr.includes(API_KEY));
    });
});
