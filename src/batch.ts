import type { CallOptions, CaploClient, WriteTarget } from './client.ts';
import type { RequestBodies, Responses } from './generated/types.ts';

/** The most items the API takes in one call. */
const BATCH_SIZE = 100;

export type BatchKey = 'entities' | 'relations';

export type BatchItem<Key extends BatchKey> = {
    entities: RequestBodies['createEntities']['entities'][number];
    relations: RequestBodies['createRelations']['relations'][number];
}[Key];

export type OnExisting = NonNullable<RequestBodies['createEntities']['on_existing']>;

/** The results of relations have every field that those of entities have. */
export type BatchResponse = Responses['createRelations'];

/**
 * Creates any number of items, in calls of 100. When a call fails, `failure` holds the error
 * and the response what the calls before it did. An item that is refused does not make the call
 * fail: check `counts.error`.
 */
export async function createAll<Key extends BatchKey>(
    client: CaploClient,
    key: Key,
    items: Array<BatchItem<Key>>,
    onExisting: OnExisting | undefined,
    target: WriteTarget
): Promise<BatchResponse & { failure?: unknown }> {
    const total: BatchResponse = {
        counts: { created: 0, error: 0, existing: 0, updated: 0 },
        results: [],
    };
    for (let offset = 0; offset < items.length; offset += BATCH_SIZE) {
        let response: BatchResponse;
        try {
            response = await client.json(
                key === 'entities' ? 'createEntities' : 'createRelations',
                {
                    ...target,
                    body: {
                        [key]: items.slice(offset, offset + BATCH_SIZE),
                        ...(onExisting ? { on_existing: onExisting } : {}),
                    },
                } as CallOptions<'createEntities' | 'createRelations'>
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
