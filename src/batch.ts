import type { CallOptions, CaploClient } from './client.ts';

/** The most items the API takes in one call. */
const BATCH_SIZE = 100;

export interface BatchResult {
    id?: string;
    index: number;
    message?: string;
    name?: string;
    reads?: string;
    status: string;
    type: string;
}

export interface BatchResponse {
    counts: { created: number; error: number; existing: number; updated: number };
    results: BatchResult[];
}

/**
 * Creates any number of items, in calls of 100. When a call fails, `failure` holds the error
 * and the response what the calls before it did.
 */
export async function createAll(
    client: CaploClient,
    key: 'entities' | 'relations',
    items: unknown[],
    onExisting: string | undefined,
    options: CallOptions
): Promise<BatchResponse & { failure?: unknown }> {
    const total: BatchResponse = {
        counts: { created: 0, error: 0, existing: 0, updated: 0 },
        results: [],
    };
    for (let offset = 0; offset < items.length; offset += BATCH_SIZE) {
        let response: BatchResponse;
        try {
            response = await client.json<BatchResponse>(
                key === 'entities' ? 'createEntities' : 'createRelations',
                {
                    ...options,
                    body: {
                        [key]: items.slice(offset, offset + BATCH_SIZE),
                        ...(onExisting ? { on_existing: onExisting } : {}),
                    },
                }
            );
        } catch (failure) {
            return { ...total, failure };
        }
        for (const status of ['created', 'error', 'existing', 'updated'] as const) {
            total.counts[status] += response.counts[status];
        }
        total.results.push(
            ...response.results.map(result => ({ ...result, index: result.index + offset }))
        );
    }
    return total;
}
