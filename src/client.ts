import { setTimeout as sleep } from 'node:timers/promises';

import { ApiError, CliError, rootMessage, UNEXPECTED_RESPONSE } from './errors.ts';
import { type Operation, type OperationId, operations } from './generated/operations.ts';
import { version } from './version.ts';

const ATTEMPT_TIMEOUT_MS = 120_000;
const MAX_ATTEMPTS = 4;
const MAX_WAIT_SECONDS = 120;
/** What the API asks for when a 429 has no usable Retry-After. */
const RATE_LIMIT_WAIT_SECONDS = 60;
const MAX_PAGE_SIZE = '100';

export interface CallOptions {
    body?: unknown;
    /** Read through this draft, or write to it. */
    draft?: string;
    id?: string;
    /** Write to main. */
    main?: boolean;
    query?: Array<[name: string, value: string]>;
}

export interface Page<T> {
    data: T[];
    has_more: boolean;
    next_cursor: string | null;
    total?: number;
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

    async json<T>(operationId: OperationId, options: CallOptions = {}): Promise<T> {
        const response = await this.#send(operationId, options);
        try {
            return (await response.json()) as T;
        } catch (error) {
            throw new CliError(
                `${this.#options.url} did not answer with JSON: ${rootMessage(error)}`,
                { cause: error }
            );
        }
    }

    async bytes(operationId: OperationId, options: CallOptions = {}): Promise<Uint8Array> {
        return new Uint8Array(await (await this.#send(operationId, options)).arrayBuffer());
    }

    /** For operations that answer without a body. */
    async run(operationId: OperationId, options: CallOptions = {}): Promise<void> {
        await (await this.#send(operationId, options)).arrayBuffer();
    }

    /** Follows `next_cursor` to the end and answers one page that holds every row. */
    async allPages<T>(operationId: OperationId, options: CallOptions = {}): Promise<Page<T>> {
        const query = options.query ?? [];
        const first = query.some(([name]) => name === 'limit')
            ? query
            : [...query, ['limit', MAX_PAGE_SIZE] as [string, string]];
        // Counting takes extra time, so only the first page asks for the total.
        const next = first.filter(([name]) => name !== 'cursor' && name !== 'include_total');
        let page = await this.json<Page<T>>(operationId, { ...options, query: first });
        const { total } = page;
        const data = [...page.data];
        while (page.has_more && page.next_cursor) {
            page = await this.json<Page<T>>(operationId, {
                ...options,
                query: [...next, ['cursor', page.next_cursor]],
            });
            data.push(...page.data);
        }
        return {
            data,
            has_more: false,
            next_cursor: null,
            ...(total === undefined ? {} : { total }),
        };
    }

    async #send(operationId: OperationId, options: CallOptions): Promise<Response> {
        const operation: Operation = operations[operationId];
        const url = new URL(
            `/api/v1${operation.path.replace('{id}', encodeURIComponent(options.id ?? ''))}`,
            this.#options.url
        );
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
