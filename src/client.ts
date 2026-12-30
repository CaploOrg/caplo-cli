import { setTimeout as sleep } from 'node:timers/promises';

import { ApiError, CliError, rootMessage, UNEXPECTED_RESPONSE } from './errors.ts';
import { type Operation, type OperationId, operations } from './generated/operations.ts';
import type { RequestBodies, Responses } from './generated/types.ts';
import { parseId } from './input.ts';
import { version } from './version.ts';

const ATTEMPT_TIMEOUT_MS = 120_000;
const MAX_ATTEMPTS = 4;
const MAX_WAIT_SECONDS = 120;
/** What the API asks for when a 429 has no usable Retry-After. */
const RATE_LIMIT_WAIT_SECONDS = 60;
const MAX_PAGE_SIZE = '100';

export interface Page<T> {
    data: T[];
    has_more: boolean;
    next_cursor: string | null;
    total?: number;
}

type Operations = typeof operations;

/** The operations that answer with JSON, with a PNG or without a body. */
export type OperationWith<Kind extends Operation['response']> = {
    [Id in OperationId]: Operations[Id]['response'] extends Kind ? Id : never;
}[OperationId];

/** The operations that answer in pages. */
export type ListOperationId = {
    [Id in keyof Responses]: Responses[Id] extends Page<unknown> ? Id : never;
}[keyof Responses];

/** One row of a list. */
export type RowOf<Id extends ListOperationId> = Responses[Id]['data'][number];

/** Where an operation reads or writes. There is no default for a write. */
interface Targets {
    none: { draft?: never; main?: never };
    read: {
        /** Read as seen in this draft. */
        draft?: string;
        main?: never;
    };
    write: WriteTarget;
}

/** A draft that someone reviews and publishes in Caplo, or the repository itself. */
export type WriteTarget = { draft: string; main?: never } | { draft?: never; main: true };

type QueryName<Id extends OperationId> =
    | Operations[Id]['query'][number]['name']
    | (Id extends 'listEntities' | 'listRelations' ? `property.${string}` : never);

/** What a call takes besides its body. */
export type CallParameters<Id extends OperationId> = {
    /** Repeat a name to give several values. */
    query?: Array<[name: QueryName<Id>, value: string]>;
} & (Operations[Id]['path'] extends `${string}{id}${string}` ? { id: string } : { id?: never }) &
    Targets[Operations[Id]['draft']];

export type CallOptions<Id extends OperationId> = CallParameters<Id> &
    (Id extends keyof RequestBodies ? { body: RequestBodies[Id] } : { body?: never });

/** The options can be left out when the operation needs none of them. */
type Options<Id extends OperationId> =
    object extends CallOptions<Id> ? [options?: CallOptions<Id>] : [options: CallOptions<Id>];

/** `CallOptions` of any operation. */
interface AnyOptions {
    body?: unknown;
    draft?: string;
    id?: string;
    main?: boolean;
    query?: Array<[name: string, value: string]>;
}

export interface ClientOptions {
    apiKey: string;
    /** Told about waits, so a paused command does not look stuck. */
    notify: (message: string) => void;
    /** Address of Caplo, such as https://app.caplo.ai. */
    url: string;
}

export class CaploClient {
    readonly #options: ClientOptions;

    constructor(options: ClientOptions) {
        this.#options = options;
    }

    /** For operations that answer with JSON. */
    async json<Id extends OperationWith<'json'>>(
        operationId: Id,
        ...[options]: Options<Id>
    ): Promise<Responses[Id]> {
        return (await this.#json(operationId, options)) as Responses[Id];
    }

    /** For operations that answer with a PNG. */
    async bytes<Id extends OperationWith<'png'>>(
        operationId: Id,
        ...[options]: Options<Id>
    ): Promise<Uint8Array> {
        return new Uint8Array(await (await this.#send(operationId, options)).arrayBuffer());
    }

    /** For operations that answer without a body. */
    async run<Id extends OperationWith<'none'>>(
        operationId: Id,
        ...[options]: Options<Id>
    ): Promise<void> {
        await (await this.#send(operationId, options)).arrayBuffer();
    }

    /** Follows `next_cursor` to the end and answers one page that holds every row. */
    async allPages<Id extends ListOperationId>(
        operationId: Id,
        ...[given]: Options<Id>
    ): Promise<Page<RowOf<Id>>> {
        const options: AnyOptions = given ?? {};
        const query = options.query ?? [];
        const first = query.some(([name]) => name === 'limit')
            ? query
            : [...query, ['limit', MAX_PAGE_SIZE] as [string, string]];
        // Counting takes extra time, so only the first page asks for the total.
        const next = first.filter(([name]) => name !== 'cursor' && name !== 'include_total');
        const read = async (query: AnyOptions['query']) =>
            (await this.#json(operationId, { ...options, query })) as Page<RowOf<Id>>;
        let page = await read(first);
        const { total } = page;
        const data = [...page.data];
        while (page.has_more && page.next_cursor) {
            page = await read([...next, ['cursor', page.next_cursor]]);
            data.push(...page.data);
        }
        return {
            data,
            has_more: false,
            next_cursor: null,
            ...(total === undefined ? {} : { total }),
        };
    }

    async #json(operationId: OperationId, options?: AnyOptions): Promise<unknown> {
        const response = await this.#send(operationId, options);
        try {
            return await response.json();
        } catch (error) {
            throw new CliError(
                `${this.#options.url} did not answer with JSON: ${rootMessage(error)}`,
                { cause: error }
            );
        }
    }

    async #send(operationId: OperationId, options: AnyOptions = {}): Promise<Response> {
        const operation: Operation = operations[operationId];
        const path = operation.path.replace('{id}', () => parseId(options.id ?? ''));
        const url = new URL(`/api/v1${path}`, this.#options.url);
        for (const [name, value] of options.query ?? []) {
            url.searchParams.append(name, value);
        }
        const headers: Record<string, string> = {
            Accept:
                operation.response === 'png' ? 'image/png, application/json' : 'application/json',
            Authorization: `Bearer ${this.#options.apiKey}`,
            'User-Agent': `caplo-cli/${version}`,
        };
        if (options.draft) {
            headers['Caplo-Draft-Id'] = options.draft;
        }
        if (options.main) {
            headers['Caplo-Write-Target'] = 'main';
        }
        if (options.body !== undefined) {
            headers['Content-Type'] = 'application/json';
        }
        const init: RequestInit = {
            headers,
            method: operation.method,
            // The API never redirects. Following one could hide a wrong address.
            redirect: 'error',
            ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        };

        for (let attempt = 1; ; attempt++) {
            const last = attempt >= MAX_ATTEMPTS;
            // Only a read is repeated after a failure that may have reached the database.
            const repeatable = operation.method === 'GET' && !last;
            let response: Response;
            try {
                response = await fetch(url, {
                    ...init,
                    signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
                });
            } catch (error) {
                if (repeatable) {
                    await this.#wait(attempt, 'No connection to Caplo');
                    continue;
                }
                throw new CliError(`Could not reach ${url.origin}: ${rootMessage(error)}`, {
                    cause: error,
                });
            }
            if (response.ok) {
                return response;
            }
            const retryAfter = Number(response.headers.get('Retry-After') ?? NaN);
            if (response.status === 429 && !last) {
                // A refused request was not carried out, so writes are repeated too.
                await response.body?.cancel();
                await this.#wait(
                    Number.isFinite(retryAfter) ? retryAfter : RATE_LIMIT_WAIT_SECONDS,
                    'Rate limit reached'
                );
                continue;
            }
            if ([502, 503, 504].includes(response.status) && repeatable) {
                await response.body?.cancel();
                await this.#wait(
                    Number.isFinite(retryAfter) ? retryAfter : attempt,
                    `Caplo answered ${response.status}`
                );
                continue;
            }
            throw await apiError(response);
        }
    }

    async #wait(seconds: number, reason: string): Promise<void> {
        const wait = Math.min(Math.max(seconds, 0), MAX_WAIT_SECONDS);
        this.#options.notify(`${reason}. Trying again in ${wait} s.`);
        await sleep(wait * 1000);
    }
}

async function apiError(response: Response): Promise<ApiError> {
    const text = await response.text();
    try {
        const { error } = JSON.parse(text) as { error?: { code?: unknown; message?: unknown } };
        if (typeof error?.code === 'string' && typeof error.message === 'string') {
            return new ApiError(response.status, error as ApiError['body']);
        }
    } catch {
        // Not JSON: a proxy or an outage page answered.
    }
    return new ApiError(response.status, {
        code: UNEXPECTED_RESPONSE,
        message: response.statusText || 'The server answered without an error message.',
    });
}
