import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
    generateMethods,
    generateOperations,
    generateTypes,
    readSpec,
    specDifferences,
} from '../scripts/spec.ts';
import { type OperationId, operations } from '../src/generated/operations.ts';
import { buildProgram } from '../src/program.ts';

test('the generated files match the saved spec', () => {
    for (const [name, content] of [
        ['operations.ts', generateOperations(readSpec())],
        ['types.ts', generateTypes(readSpec())],
        ['methods.ts', generateMethods(readSpec())],
    ] as const) {
        const file = new URL(`../src/generated/${name}`, import.meta.url);
        assert.equal(
            readFileSync(file, 'utf8').replaceAll('\r\n', '\n'),
            content,
            'Run `npm run generate`.'
        );
    }
});

test('a schema that has no known type is refused, not guessed', () => {
    for (const schema of [{ oneOf: [] }, { type: 'tuple' }]) {
        const spec = readSpec();
        spec.components.schemas.Draft = schema;
        assert.throws(() => generateTypes(spec), /Can't write/);
    }
});

// Building the program also fails when a query parameter has no flag.
test('every operation of the API has a command', () => {
    const covered = new Set<OperationId>();
    buildProgram(covered);
    assert.deepEqual([...covered].sort(), Object.keys(operations).sort());
});

test('a method never takes two things with the same name', () => {
    const spec = readSpec();
    const body = spec.paths['/entities/{id}']!.patch!.requestBody!.content['application/json']!;
    body.schema.properties!.draft = { type: 'string' };
    assert.throws(() => generateTypes(spec), /updateEntity takes two things with the same name/);
});

test('the comparison names what was added, removed and changed', () => {
    const saved = readSpec();
    const live = structuredClone(saved);
    delete live.paths['/me'];
    live.paths['/reports'] = { get: { operationId: 'listReports', responses: {} } };
    live.paths['/drafts']!.get!.parameters = [];
    live.components.schemas.Draft = {};
    assert.deepEqual(specDifferences(saved, saved), []);
    assert.deepEqual(specDifferences(saved, live), [
        'added: GET /reports',
        'changed: GET /drafts',
        'changed: schema Draft',
        'removed: GET /me',
    ]);
});
