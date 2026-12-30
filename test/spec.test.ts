import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { generateOperations, readSpec, specDifferences } from '../scripts/spec.ts';
import { type OperationId, operations } from '../src/generated/operations.ts';
import { buildProgram } from '../src/program.ts';

test('the generated operations match the saved spec', () => {
    const file = new URL('../src/generated/operations.ts', import.meta.url);
    assert.equal(
        readFileSync(file, 'utf8').replaceAll('\r\n', '\n'),
        generateOperations(readSpec()),
        'Run `npm run generate`.'
    );
});

// Building the program also fails when a query parameter has no flag.
test('every operation of the API has a command', () => {
    const covered = new Set<OperationId>();
    buildProgram(covered);
    assert.deepEqual([...covered].sort(), Object.keys(operations).sort());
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
