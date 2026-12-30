import { createAll } from './batch.ts';
import { type CallOptions, type ClientOptions, CaploClient as Transport } from './client.ts';
import { UsageError } from './errors.ts';
import { Methods } from './generated/methods.ts';
import { type Operation, type OperationId, operations } from './generated/operations.ts';
import { parseId } from './input.ts';

/** The Caplo API for scripts, with one method per operation. */
export class CaploClient extends Methods {
    constructor(options: ClientOptions) {
        const transport = new Transport(options);
        super((operationId, params) => call(transport, operationId, { ...params }));
    }
}

/** Turns the one object that a method takes into a request. */
async function call(
    transport: Transport,
    operationId: OperationId,
    { all, draft, main, ...fields }: Record<string, unknown>
): Promise<unknown> {
    const operation: Operation = operations[operationId];
    const options: CallOptions = { main: main === true };
    if (draft !== undefined) {
        options.draft = parseId(String(draft));
    }
    if (operation.path.includes('{id}')) {
        options.id = parseId(String(fields.id));
        delete fields.id;
    }
    if (operationId === 'createEntities') {
        return createMany(transport, 'entities', fields, options);
    }
    if (operationId === 'createRelations') {
        return createMany(transport, 'relations', fields, options);
    }
    if (operation.method === 'GET') {
        options.query = queryOf(fields);
    } else if (operation.method !== 'DELETE') {
        options.body = fields;
    }
    switch (operation.response) {
        case 'json':
            return all
                ? transport.allPages(operationId, options)
                : transport.json(operationId, options);
        case 'none':
            return transport.run(operationId, options);
        case 'png':
            return transport.bytes(operationId, options);
    }
}

async function createMany(
    transport: Transport,
    key: 'entities' | 'relations',
    { [key]: items, on_existing: onExisting, ...others }: Record<string, unknown>,
    options: CallOptions
): Promise<unknown> {
    const unknown = Object.keys(others);
    if (unknown.length > 0) {
        throw new UsageError(`Unknown fields next to "${key}": ${unknown.join(', ')}`);
    }
    const { failure, ...response } = await createAll(
        transport,
        key,
        items as unknown[],
        onExisting as string | undefined,
        options
    );
    if (failure !== undefined) {
        throw failure;
    }
    return response;
}

function queryOf(fields: Record<string, unknown>): Array<[string, string]> {
    return Object.entries(fields).flatMap(([name, value]) => {
        if (Array.isArray(value) && value.length === 0) {
            // Without this, a list of ids that turns out empty would match every row.
            throw new UsageError(`"${name}" is an empty list, which would not filter at all.`);
        }
        return [value]
            .flat()
            .filter(item => item !== undefined)
            .map((item): [string, string] => [name, String(item)]);
    });
}
