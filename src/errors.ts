/** Something the caller typed is wrong. Exits with 2. */
export class UsageError extends Error {}

/** The command could not be carried out. Exits with 1. */
export class CliError extends Error {}

/** There is no API key that can be used. Exits with 3, like a key the API refuses. */
export class KeyError extends CliError {}

/** The code of an answer that did not come from the API, such as the page of a proxy. */
export const UNEXPECTED_RESPONSE = 'unexpected_response';

interface ApiErrorBody {
    code: string;
    message: string;
    details?: unknown[];
}

/** The API answered with an error status. Exits with 3 for 401, 4 for 403, and 1 otherwise. */
export class ApiError extends Error {
    readonly status: number;
    readonly body: ApiErrorBody;

    constructor(status: number, body: ApiErrorBody) {
        super(body.message);
        this.status = status;
        this.body = body;
    }
}

function errorMessage(error: unknown): string {
    if (!(error instanceof Error)) {
        return String(error);
    }
    // Failed connections to several addresses come as an AggregateError without a message.
    return error.message || (error as NodeJS.ErrnoException).code || error.name;
}

/** The innermost cause: `fetch` reports every network failure as "fetch failed". */
export function rootMessage(error: unknown): string {
    let current = error;
    while (current instanceof Error && current.cause instanceof Error) {
        current = current.cause;
    }
    return errorMessage(current);
}

function detailLines(details: unknown[] | undefined): string[] {
    // A single problem is already in the message.
    if (!details || details.length < 2) {
        return [];
    }
    return details.map(detail => {
        const { message, path } = (detail ?? {}) as { message?: unknown; path?: unknown };
        return typeof message === 'string'
            ? `  ${typeof path === 'string' ? `${path}: ` : ''}${message}`
            : `  ${JSON.stringify(detail)}`;
    });
}

/** What the user reads on stderr. With `json`, an API error keeps the shape the API sent. */
export function describeError(error: unknown, json: boolean): string {
    if (error instanceof ApiError) {
        if (json) {
            return JSON.stringify({ status: error.status, error: error.body }, null, 2);
        }
        const hint = error.status === 401 ? ['Run `caplo login`, or check CAPLO_AI_API_KEY.'] : [];
        return [
            `Error: ${error.message} (${error.body.code}, HTTP ${error.status})`,
            ...detailLines(error.body.details),
            ...hint,
        ].join('\n');
    }
    const message = errorMessage(error);
    return json
        ? JSON.stringify({ error: { code: 'cli_error', message } }, null, 2)
        : `Error: ${message}`;
}

export function exitCodeOf(error: unknown): number {
    if (error instanceof UsageError) {
        return 2;
    }
    if (error instanceof KeyError) {
        return 3;
    }
    // A proxy can answer 401 or 403 as well, which says nothing about the key.
    if (error instanceof ApiError && error.body.code !== UNEXPECTED_RESPONSE) {
        if (error.status === 401) {
            return 3;
        }
        if (error.status === 403) {
            return 4;
        }
    }
    return 1;
}
