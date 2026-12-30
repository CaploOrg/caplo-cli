/**
 * A stand-in for the Caplo API that holds the CLI to the real contract: every request, and
 * every answer a test gives, is validated against spec/openapi.json.
 */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';
import type { TestContext } from 'node:test';

import { Ajv2020 } from 'ajv/dist/2020.js';

import { readSpec } from '../scripts/spec.ts';

type Schema = Record<string, unknown>;

interface Operation {
    operationId: string;
    parameters?: Array<{ in: string; name: string; required?: boolean; schema: Schema }>;
    requestBody?: { content: { 'application/json': { schema: Schema } } };
    responses: Record<string, { content?: Record<string, { schema: Schema }> }>;
}

export interface MockRequest {
    body: any;
    headers: IncomingHttpHeaders;
    id: string | undefined;
    operationId: string;
    query: URLSearchParams;
}

export interface MockAnswer {
    body?: unknown;
    headers?: Record<string, string>;
    status?: number;
}

const spec = readSpec();
const ajv = new Ajv2020({ allErrors: true, strict: false });
ajv.addFormat('uuid', /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
ajv.addFormat('date-time', value => !Number.isNaN(Date.parse(value)) && value.includes('T'));
ajv.addSchema({ $id: 'spec', components: spec.components });

function check(schema: Schema, value: unknown, what: string): void {
    const resolved = JSON.parse(
        JSON.stringify(schema).replaceAll('"#/components/', '"spec#/components/')
    ) as Schema;
    const validate = ajv.compile(resolved);
    assert.ok(validate(value), `${what} breaks the contract: ${ajv.errorsText(validate.errors)}`);
}

function findOperation(method: string, pathname: string): { id?: string; operation: Operation } {
    for (const [path, methods] of Object.entries(spec.paths)) {
        const match = new RegExp(`^/api/v1${path.replace('{id}', '([^/]+)')}$`).exec(pathname);
        const operation = methods[method.toLowerCase()];
        if (match && operation) {
            return {
                operation: operation as unknown as Operation,
                ...(match[1] === undefined ? {} : { id: match[1] }),
            };
        }
    }
    throw new Error(`The API has no ${method} ${pathname}`);
}

function checkRequest(operation: Operation, request: MockRequest): void {
    const parameters = operation.parameters ?? [];
    const known = parameters.filter(({ in: location }) => location === 'query');
    const takesProperties = ['listEntities', 'listRelations'].includes(operation.operationId);
    for (const name of new Set(request.query.keys())) {
        if (takesProperties && name.startsWith('property.')) {
            continue;
        }
        const parameter = known.find(candidate => candidate.name === name);
        assert.ok(parameter, `${operation.operationId} has no query parameter ${name}`);
        const values = request.query.getAll(name);
        const value = values.length > 1 ? values : values[0];
        check(
            parameter.schema,
            parameter.schema.type === 'integer' ? Number(value) : value,
            `query.${name}`
        );
    }
    if (request.id !== undefined) {
        check(parameters.find(({ in: location }) => location === 'path')!.schema, request.id, 'id');
    }

    const headers = parameters.filter(({ in: location }) => location === 'header');
    const draft = request.headers['caplo-draft-id'];
    const target = request.headers['caplo-write-target'];
    for (const [name, value] of [
        ['Caplo-Draft-Id', draft],
        ['Caplo-Write-Target', target],
    ] as const) {
        if (value !== undefined) {
            const header = headers.find(candidate => candidate.name === name);
            assert.ok(header, `${operation.operationId} does not take ${name}`);
            check(header.schema, value, name);
        }
    }
    if (headers.some(({ name }) => name === 'Caplo-Write-Target')) {
        assert.ok((draft === undefined) !== (target === undefined), 'needs exactly one target');
    }

    const bodySchema = operation.requestBody?.content['application/json'].schema;
    if (bodySchema) {
        assert.equal(request.headers['content-type'], 'application/json');
        check(bodySchema, request.body, 'body');
    } else {
        assert.equal(request.body, undefined, `${operation.operationId} takes no body`);
    }
}

function checkAnswer(operation: Operation, status: number, body: unknown): void {
    const response = operation.responses[String(status)];
    const schema = response?.content?.['application/json']?.schema;
    if (schema) {
        check(schema, body, `test answer of ${operation.operationId}`);
    }
}

export interface MockApi {
    requests: MockRequest[];
    url: string;
}

/** Answers in turn; the last answer repeats. Stops, and reports contract breaks, after the test. */
export async function mockApi(
    t: TestContext,
    ...answers: Array<MockAnswer | ((request: MockRequest) => MockAnswer)>
): Promise<MockApi> {
    const requests: MockRequest[] = [];
    const failures: unknown[] = [];
    const server = createServer((incoming, outgoing) => {
        void (async () => {
            const url = new URL(incoming.url!, 'http://localhost');
            const bytes = await buffer(incoming);
            const { id, operation } = findOperation(incoming.method!, url.pathname);
            const request: MockRequest = {
                body: bytes.length > 0 ? JSON.parse(bytes.toString('utf8')) : undefined,
                headers: incoming.headers,
                id,
                operationId: operation.operationId,
                query: url.searchParams,
            };
            const next = answers[Math.min(requests.length, answers.length - 1)] ?? {};
            requests.push(request);
            checkRequest(operation, request);
            const {
                body,
                headers = {},
                status = 200,
            } = typeof next === 'function' ? next(request) : next;
            checkAnswer(operation, status, body);
            if (body instanceof Uint8Array) {
                outgoing.writeHead(status, { 'Content-Type': 'image/png', ...headers }).end(body);
            } else {
                outgoing
                    .writeHead(status, { 'Content-Type': 'application/json', ...headers })
                    .end(body === undefined ? undefined : JSON.stringify(body));
            }
        })().catch((error: unknown) => {
            failures.push(error);
            outgoing.writeHead(400).end('contract broken, see the test output');
        });
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => {
        server.close();
        server.closeAllConnections();
        assert.deepEqual(failures, []);
    });
    return { requests, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}
