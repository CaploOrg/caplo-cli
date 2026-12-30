/**
 * Keeps the CLI in step with the public OpenAPI document.
 *
 *   node scripts/spec.ts update     Fetch the live document, save it and regenerate.
 *   node scripts/spec.ts generate   Regenerate src/generated from the saved document.
 *   node scripts/spec.ts check      Fail when the live document differs from the saved one.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const LIVE_SPEC_URL = 'https://app.caplo.ai/api/v1/openapi.json';
const SPEC_FILE = new URL('../spec/openapi.json', import.meta.url);
const OPERATIONS_FILE = new URL('../src/generated/operations.ts', import.meta.url);
const TYPES_FILE = new URL('../src/generated/types.ts', import.meta.url);
const METHODS_FILE = new URL('../src/generated/methods.ts', import.meta.url);

interface JsonSchema {
    $ref?: string;
    additionalProperties?: boolean | JsonSchema;
    anyOf?: JsonSchema[];
    description?: string;
    enum?: string[];
    items?: JsonSchema;
    properties?: Record<string, JsonSchema>;
    required?: string[];
    type?: string | string[];
}

interface SpecOperation {
    description?: string;
    operationId: string;
    parameters?: Array<{
        description?: string;
        in: string;
        name: string;
        required?: boolean;
        schema: JsonSchema;
    }>;
    requestBody?: { content: Record<string, { schema: JsonSchema }> };
    responses: Record<string, { content?: Record<string, { schema: JsonSchema }> }>;
    summary?: string;
}

export interface Spec {
    components: { schemas: Record<string, JsonSchema> };
    paths: Record<string, Record<string, SpecOperation>>;
}

export function readSpec(): Spec {
    return JSON.parse(readFileSync(SPEC_FILE, 'utf8')) as Spec;
}

/** What an operation answers when it succeeds, by media type. */
function successContent(operation: SpecOperation): Record<string, { schema: JsonSchema }> {
    const success = Object.entries(operation.responses).find(([status]) => status.startsWith('2'));
    return success?.[1].content ?? {};
}

function responseKind(operation: SpecOperation): 'json' | 'none' | 'png' {
    const types = Object.keys(successContent(operation));
    if (types.length === 0) {
        return 'none';
    }
    if (types.includes('application/json')) {
        return 'json';
    }
    if (types.includes('image/png')) {
        return 'png';
    }
    throw new Error(
        `${operation.operationId} answers ${types.join(', ')}, which the CLI can't read`
    );
}

function isFlag(schema: JsonSchema): boolean {
    return isDeepStrictEqual(schema.enum, ['true', 'false']);
}

/** Whether an operation reads through a draft, writes to a draft or main, or does neither. */
function draftUse(operation: SpecOperation): 'none' | 'read' | 'write' {
    const headers = (operation.parameters ?? [])
        .filter(parameter => parameter.in === 'header')
        .map(({ name }) => name);
    return headers.includes('Caplo-Write-Target')
        ? 'write'
        : headers.includes('Caplo-Draft-Id')
          ? 'read'
          : 'none';
}

/** The table of operations the client calls, as TypeScript source. */
export function generateOperations(spec: Spec): string {
    const operations: Record<string, unknown> = {};
    for (const [path, methods] of Object.entries(spec.paths)) {
        for (const [method, operation] of Object.entries(methods)) {
            const parameters = operation.parameters ?? [];
            const names = (location: string) =>
                parameters.filter(parameter => parameter.in === location).map(({ name }) => name);
            const unknownPath = names('path').filter(name => name !== 'id');
            if (unknownPath.length > 0) {
                throw new Error(`${operation.operationId} has path parameters besides {id}`);
            }
            const query = parameters
                .filter(parameter => parameter.in === 'query')
                .map(({ name, schema }) => ({
                    name,
                    kind: schema.anyOf?.some(branch => branch.type === 'array')
                        ? 'list'
                        : isFlag(schema)
                          ? 'flag'
                          : 'value',
                }));
            operations[operation.operationId] = {
                method: method.toUpperCase(),
                path,
                query,
                draft: draftUse(operation),
                response: responseKind(operation),
            };
        }
    }
    return `// Generated from spec/openapi.json by \`npm run generate\`. Do not edit.

export interface Operation {
    readonly method: string;
    readonly path: string;
    readonly query: ReadonlyArray<{
        readonly name: string;
        /** \`list\` repeats, \`flag\` is sent as \`true\`, \`value\` is sent as given. */
        readonly kind: 'flag' | 'list' | 'value';
    }>;
    /** \`read\` may read through a draft; \`write\` must name a draft or main. */
    readonly draft: 'none' | 'read' | 'write';
    readonly response: 'json' | 'none' | 'png';
}

export const operations = ${JSON.stringify(operations, null, 4)} as const satisfies Record<string, Operation>;

export type OperationId = keyof typeof operations;
`;
}

/** Keywords that say which values are valid, but not of what type they are. */
const UNTYPED_KEYWORDS = new Set([
    'default',
    'description',
    'exclusiveMinimum',
    'format',
    'maxItems',
    'maxLength',
    'maximum',
    'minItems',
    'minLength',
    'minimum',
    'pattern',
    'propertyNames',
]);
const TYPED_KEYWORDS = new Set([
    '$ref',
    'additionalProperties',
    'anyOf',
    'enum',
    'items',
    'properties',
    'required',
    'type',
]);

/** A schema as a TypeScript type. Fails on what it does not know, rather than being wrong. */
function typeOf(schema: JsonSchema, indent = ''): string {
    for (const keyword of Object.keys(schema)) {
        if (!TYPED_KEYWORDS.has(keyword) && !UNTYPED_KEYWORDS.has(keyword)) {
            throw new Error(`Can't write a schema with "${keyword}" as a type`);
        }
    }
    if (schema.$ref !== undefined) {
        return schema.$ref.replace('#/components/schemas/', '');
    }
    if (schema.anyOf) {
        return schema.anyOf.map(branch => typeOf(branch, indent)).join(' | ');
    }
    if (schema.enum) {
        return schema.enum.map(value => JSON.stringify(value)).join(' | ');
    }
    if (schema.type === undefined) {
        return 'unknown';
    }
    return [schema.type]
        .flat()
        .map(type => {
            switch (type) {
                case 'array':
                    return `Array<${typeOf(schema.items ?? {}, indent)}>`;
                case 'boolean':
                case 'null':
                case 'string':
                    return type;
                case 'integer':
                case 'number':
                    return 'number';
                case 'object':
                    return objectType(schema, indent);
                default:
                    throw new Error(`Can't write the schema type "${type}" as a type`);
            }
        })
        .join(' | ');
}

function objectType(schema: JsonSchema, indent: string): string {
    const { additionalProperties, properties, required = [] } = schema;
    const others = typeof additionalProperties === 'object' ? additionalProperties : undefined;
    if (!properties) {
        return `Record<string, ${typeOf(others ?? {}, indent)}>`;
    }
    if (others) {
        throw new Error("Can't write an object with both named and other properties as a type");
    }
    const inner = `${indent}    `;
    const fields = Object.entries(properties).map(([name, property]) => {
        const key = /^[a-z_]\w*$/i.test(name) ? name : JSON.stringify(name);
        const optional = required.includes(name) ? '' : '?';
        return `${comment(property, inner)}${inner}${key}${optional}: ${typeOf(property, inner)};\n`;
    });
    return `{\n${fields.join('')}${indent}}`;
}

function comment({ description }: JsonSchema, indent = ''): string {
    if (!description) {
        return '';
    }
    const lines = description.replaceAll('*/', '*\\/').split('\n');
    return lines.length === 1
        ? `${indent}/** ${lines[0]} */\n`
        : `${indent}/**\n${lines.map(line => `${indent} * ${line}`.trimEnd()).join('\n')}\n${indent} */\n`;
}

/** Take `property.<key>` as a filter, which the document only says in words. */
const FILTER_BY_PROPERTY = ['listEntities', 'listRelations'];
/** Take 100 items in one call. The client sends more than that in several. */
const IN_BATCHES = ['createEntities', 'createRelations'];

/** Everything one method takes, as one object: id, target, query parameters and body. */
function paramsOf(operation: SpecOperation): { optional: boolean; type: string } | undefined {
    const { operationId, parameters = [] } = operation;
    const body = operation.requestBody?.content['application/json']?.schema;
    const path = parameters.filter(parameter => parameter.in === 'path');
    const query = parameters.filter(parameter => parameter.in === 'query');
    const draft = draftUse(operation);
    if (body && query.length > 0) {
        throw new Error(`${operationId} has query parameters next to a body`);
    }

    const fields: Array<[name: string, schema: JsonSchema]> = [];
    for (const { name, schema } of path) {
        fields.push([name, schema]);
    }
    if (draft === 'read') {
        fields.push(['draft', { description: 'Read as seen in this draft.', type: 'string' }]);
    }
    if (query.some(({ name }) => name === 'cursor')) {
        const description = 'Follow the pages to the end, and answer every row at once.';
        fields.push(['all', { description, type: 'boolean' }]);
    }
    for (const { description, name, schema } of query) {
        fields.push([name, { ...(isFlag(schema) ? { type: 'boolean' } : schema), description }]);
    }
    fields.push(...Object.entries(body?.properties ?? {}));

    const names = fields.map(([name]) => name);
    if (draft === 'write') {
        names.push('draft', 'main');
    }
    if (new Set(names).size < names.length) {
        throw new Error(`${operationId} takes two things with the same name: ${names.join(', ')}`);
    }
    if (names.length === 0) {
        return undefined;
    }
    const required = [
        ...path.map(({ name }) => name),
        ...query.filter(parameter => parameter.required).map(({ name }) => name),
        ...(body?.required ?? []),
    ];
    const parts = [objectType({ properties: Object.fromEntries(fields), required }, '    ')];
    if (draft === 'write') {
        parts.push('WriteTarget');
    }
    if (FILTER_BY_PROPERTY.includes(operationId)) {
        parts.push('PropertyFilters');
    }
    return { optional: required.length === 0 && draft !== 'write', type: parts.join(' & ') };
}

function answerOf(operation: SpecOperation): string {
    switch (responseKind(operation)) {
        case 'json':
            return typeOf(successContent(operation)['application/json']!.schema, '    ');
        case 'none':
            return 'void';
        case 'png':
            return 'Uint8Array';
    }
}

function operationsOf(spec: Spec): SpecOperation[] {
    return Object.values(spec.paths).flatMap(methods => Object.values(methods));
}

/** The types of what the API takes and answers, as TypeScript source. */
export function generateTypes(spec: Spec): string {
    const byOperation = (typeFor: (operation: SpecOperation) => string | undefined): string => {
        const lines = operationsOf(spec).flatMap(operation => {
            const type = typeFor(operation);
            return type === undefined ? [] : [`    ${operation.operationId}: ${type};\n`];
        });
        return `{\n${lines.join('')}}`;
    };
    return [
        '// Generated from spec/openapi.json by `npm run generate`. Do not edit.\n',
        ...Object.entries(spec.components.schemas).map(
            ([name, schema]) => `${comment(schema)}export type ${name} = ${typeOf(schema)};\n`
        ),
        `/** A draft that someone reviews and publishes in Caplo, or main. There is no default. */
export type WriteTarget = { draft: string; main?: never } | { draft?: never; main: true };
`,
        `/** Only rows with exactly this text as the property, such as \`'property.owner': 'Sales'\`. */
export type PropertyFilters = { [name: \`property.\${string}\`]: string };
`,
        `/** What the method of each operation takes. The others take nothing. */
export type Params = ${byOperation(operation => paramsOf(operation)?.type)};
`,
        `/** What the method of each operation answers. */
export type Responses = ${byOperation(answerOf)};
`,
    ].join('\n');
}

/** A class with one method per operation, as TypeScript source. */
export function generateMethods(spec: Spec): string {
    const methods = operationsOf(spec).map(operation => {
        const { description, operationId, summary } = operation;
        const params = paramsOf(operation);
        const about = [
            summary,
            description,
            ...(IN_BATCHES.includes(operationId)
                ? [
                      'More than 100 are sent in several calls. When one fails, the earlier ones are done.',
                  ]
                : []),
        ].filter(part => part !== undefined);
        const argument = params
            ? `params${params.optional ? '?' : ''}: Params['${operationId}']`
            : '';
        return `${comment({ description: about.join('\n\n') }, '    ')}    ${operationId}(${argument}): Promise<Responses['${operationId}']> {
        return this.#call('${operationId}'${params ? ', params' : ''});
    }
`;
    });
    return `// Generated from spec/openapi.json by \`npm run generate\`. Do not edit.

import type { OperationId } from './operations.ts';
import type { Params, Responses } from './types.ts';

/** Carries out an operation. It has to answer what \`Responses\` says. */
export type Call = (operationId: OperationId, params?: object) => Promise<any>;

export class Methods {
    readonly #call: Call;

    constructor(call: Call) {
        this.#call = call;
    }

${methods.join('\n')}}
`;
}

/** Names of the operations and components that differ between two documents. */
export function specDifferences(saved: Spec, live: Spec): string[] {
    const flatten = (spec: Spec): Record<string, unknown> =>
        Object.fromEntries([
            ...Object.entries(spec.paths).flatMap(([path, methods]) =>
                Object.entries(methods).map(([method, operation]) => [
                    `${method.toUpperCase()} ${path}`,
                    operation,
                ])
            ),
            ...Object.entries(spec.components.schemas).map(([name, schema]) => [
                `schema ${name}`,
                schema,
            ]),
        ]) as Record<string, unknown>;
    const before = flatten(saved);
    const after = flatten(live);
    const differences: string[] = [];
    for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
        if (!(name in after)) {
            differences.push(`removed: ${name}`);
        } else if (!(name in before)) {
            differences.push(`added: ${name}`);
        } else if (!isDeepStrictEqual(before[name], after[name])) {
            differences.push(`changed: ${name}`);
        }
    }
    return differences.sort();
}

async function fetchLiveSpec(): Promise<Spec> {
    const response = await fetch(LIVE_SPEC_URL, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) {
        throw new Error(`${LIVE_SPEC_URL} answered ${response.status}`);
    }
    return (await response.json()) as Spec;
}

async function main(command: string | undefined): Promise<void> {
    if (command === 'check') {
        const differences = specDifferences(readSpec(), await fetchLiveSpec());
        if (differences.length > 0) {
            console.error('The live API differs from spec/openapi.json:');
            console.error(differences.map(difference => `  ${difference}`).join('\n'));
            console.error('Run `npm run spec:update` and adapt the commands.');
            process.exitCode = 1;
            return;
        }
        console.log('spec/openapi.json matches the live API.');
        return;
    }
    if (command === 'update') {
        writeFileSync(SPEC_FILE, `${JSON.stringify(await fetchLiveSpec(), null, 2)}\n`);
    } else if (command !== 'generate') {
        throw new Error('Usage: node scripts/spec.ts <update|generate|check>');
    }
    writeFileSync(OPERATIONS_FILE, generateOperations(readSpec()));
    writeFileSync(TYPES_FILE, generateTypes(readSpec()));
    writeFileSync(METHODS_FILE, generateMethods(readSpec()));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    await main(process.argv[2]);
}
