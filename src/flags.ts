import { type Command, Option } from 'commander';

import type { CallParameters } from './client.ts';
import { UsageError } from './errors.ts';
import { type Operation, type OperationId, operations } from './generated/operations.ts';
import { parseId, splitPair } from './input.ts';

/** The parsed flags of a command, by camel-cased name. */
export type Flags = Record<string, unknown>;

interface QueryFlag {
    flags: string;
    help: string;
    choices?: string[];
}

/**
 * How each query parameter of the API looks on the command line. An operation's own entry
 * (`operationId.parameter`) wins over the shared one. A test fails when the API has a
 * parameter that is missing here.
 */
const QUERY_FLAGS: Record<string, QueryFlag> = {
    cursor: { flags: '--cursor <cursor>', help: 'continue from the cursor of an earlier page' },
    entity: {
        flags: '--entity <id>',
        help: 'only relations from or to this entity',
    },
    'listDiagrams.entity': {
        flags: '--entity <id>',
        help: 'only diagrams that show this entity (main only)',
    },
    from: { flags: '--from <id>', help: 'only relations from this entity' },
    from_type: {
        flags: '--from-type <type>',
        help: 'only types allowed from this entity type; needs --to-type',
    },
    height: { flags: '--height <pixels>', help: 'fit the image in this height, up to 2400' },
    id: { flags: '--id <id>', help: 'only the row with this id, up to 100' },
    include_deleted: { flags: '--include-deleted', help: 'also return deleted rows' },
    include_total: {
        flags: '--include-total',
        help: 'also count the rows that match over all pages',
    },
    limit: { flags: '--limit <number>', help: 'rows per page, 1 to 100' },
    q: {
        flags: '-s, --search <words>',
        help: 'only names with all these words; repeat for alternatives',
    },
    'listDiagrams.q': { flags: '-s, --search <text>', help: 'only names with this text' },
    status: {
        choices: ['open', 'published'],
        flags: '--status <status>',
        help: 'only drafts in this state',
    },
    to: { flags: '--to <id>', help: 'only relations to this entity' },
    to_type: {
        flags: '--to-type <type>',
        help: 'only types allowed to this entity type; needs --from-type',
    },
    type: { flags: '--type <type>', help: 'only this type' },
    updated_after: {
        flags: '--updated-after <time>',
        help: 'only rows changed after this ISO 8601 time, oldest change first',
    },
    width: { flags: '--width <pixels>', help: 'fit the image in this width, up to 2400' },
};

/** A flag that may be given several times. */
export function repeatable(flags: string, help: string): Option {
    return new Option(flags, `${help} (repeatable)`).argParser(
        (value: string, previous: string[] | undefined) => [...(previous ?? []), value]
    );
}

function queryFlag(operationId: OperationId, name: string): QueryFlag {
    const flag = QUERY_FLAGS[`${operationId}.${name}`] ?? QUERY_FLAGS[name];
    if (!flag) {
        throw new Error(`No flag for query parameter "${name}" of ${operationId}`);
    }
    return flag;
}

/** Adds the flags the API's own description of the operation calls for, around `own`. */
export function addOperationFlags(command: Command, operationId: OperationId, own: Option[]): void {
    const operation: Operation = operations[operationId];
    for (const { kind, name } of operation.query) {
        const { choices, flags, help } = queryFlag(operationId, name);
        const option = kind === 'list' ? repeatable(flags, help) : new Option(flags, help);
        if (choices) {
            option.choices(choices);
        }
        command.addOption(option);
    }
    for (const option of own) {
        command.addOption(option);
    }
    if (operation.draft === 'read') {
        command.option('--draft <id>', 'read as seen in this draft');
    }
    if (operation.draft === 'write') {
        command.addOption(new Option('--draft <id>', 'write to this draft').conflicts('main'));
        command.option('--main', 'write straight to main');
    }
}

/** The request the flags stand for: query parameters and where to read or write. */
export function callOptions<Id extends OperationId>(
    operationId: Id,
    flags: Flags,
    id?: string
): CallParameters<Id> {
    const operation: Operation = operations[operationId];
    if (operation.draft === 'write' && !flags.draft && !flags.main) {
        throw new UsageError('Choose where to write: --draft <id>, or --main.');
    }
    const query: Array<[string, string]> = [];
    for (const { kind, name } of operation.query) {
        const attribute = new Option(queryFlag(operationId, name).flags).attributeName();
        const value = flags[attribute];
        if (value === undefined) {
            continue;
        }
        if (kind === 'flag') {
            query.push([name, 'true']);
        } else {
            for (const item of Array.isArray(value) ? (value as string[]) : [value as string]) {
                query.push([name, item]);
            }
        }
    }
    return {
        ...(id === undefined ? {} : { id: parseId(id) }),
        ...(flags.draft === undefined ? {} : { draft: parseId(flags.draft as string) }),
        ...(flags.main ? { main: true } : {}),
        query,
        // The commands have the flags and the argument that the operation calls for.
    } as CallParameters<Id>;
}

/** `--property key=value` on a list, which the API takes as `property.<key>=<value>`. */
export function propertyFilters(
    pairs: string[] | undefined
): Array<[name: `property.${string}`, value: string]> {
    return (pairs ?? []).map(pair => {
        const [key, value] = splitPair(pair);
        return [`property.${key}`, value];
    });
}
