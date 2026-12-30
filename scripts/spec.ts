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
    operationId: string;
    parameters?: Array<{ in: string; name: string; schema: JsonSchema }>;
    requestBody?: { content: Record<string, { schema: JsonSchema }> };
    responses: Record<string, { content?: Record<string, { schema: JsonSchema }> }>;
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
            const headers = names('header');
            const query = parameters
                .filter(parameter => parameter.in === 'query')
                .map(({ name, schema }) => ({
                    name,
                    kind: schema.anyOf?.some(branch => branch.type === 'array')
                        ? 'list'
                        : isDeepStrictEqual(schema.enum, ['true', 'false'])
                          ? 'flag'
                          : 'value',
                }));
            operations[operation.operationId] = {
                method: method.toUpperCase(),
                path,
                query,
                draft: headers.includes('Caplo-Write-Target')
                    ? 'write'
                    : headers.includes('Caplo-Draft-Id')
                      ? 'read'
                      : 'none',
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

/** The types of what the API takes and answers, as TypeScript source. */
export function generateTypes(spec: Spec): string {
    const bodies: Record<string, JsonSchema> = {};
    const responses: Record<string, JsonSchema> = {};
    for (const operation of Object.values(spec.paths).flatMap(methods => Object.values(methods))) {
        const body = operation.requestBody?.content['application/json'];
        if (body) {
            bodies[operation.operationId] = body.schema;
        }
        const response = successContent(operation)['application/json'];
        if (response) {
            responses[operation.operationId] = response.schema;
        }
    }
    const byOperation = (properties: Record<string, JsonSchema>): JsonSchema => ({
        properties,
        required: Object.keys(properties),
        type: 'object',
    });
    const types: Record<string, JsonSchema> = {
        ...spec.components.schemas,
        RequestBodies: {
            description: 'What each operation takes as its body. The others take none.',
            ...byOperation(bodies),
        },
        Responses: {
            description: 'What each operation answers. The others answer no JSON.',
            ...byOperation(responses),
        },
    };
    return [
        '// Generated from spec/openapi.json by `npm run generate`. Do not edit.\n',
        ...Object.entries(types).map(
            ([name, schema]) => `${comment(schema)}export type ${name} = ${typeOf(schema)};\n`
        ),
    ].join('\n');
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
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    await main(process.argv[2]);
}
