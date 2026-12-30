export const ENTITY = '11111111-1111-4111-8111-111111111111';
export const OTHER = '22222222-2222-4222-8222-222222222222';
export const RELATION = '33333333-3333-4333-8333-333333333333';
export const DRAFT = '44444444-4444-4444-8444-444444444444';
export const DIAGRAM = '55555555-5555-4555-8555-555555555555';
export const USER = '66666666-6666-4666-8666-666666666666';

const NOW = '2026-12-01T10:00:00.000Z';
const AUDIT = {
    created_at: NOW,
    creator_id: USER,
    deleted_at: null,
    deleted_by: null,
    updated_at: NOW,
    updater_id: null,
};

export const entity = (overrides: object = {}) => ({
    ...AUDIT,
    id: ENTITY,
    name: 'CRM',
    properties: { owner: 'Sales' },
    type: 'application',
    ...overrides,
});

export const relation = (overrides: object = {}) => ({
    ...AUDIT,
    from: ENTITY,
    from_type: 'application',
    id: RELATION,
    name: 'orders',
    properties: {},
    to: OTHER,
    to_type: 'application',
    type: 'flows',
    ...overrides,
});

export const draft = {
    created_at: NOW,
    creator_id: USER,
    description: null,
    id: DRAFT,
    is_private: false,
    name: 'CMDB sync',
    owner_id: USER,
    reviewer_id: null,
    status: 'open',
    updated_at: NOW,
    updater_id: null,
    url: `https://app.caplo.ai/drafts/${DRAFT}`,
};

export const diagram = {
    description: null,
    id: DIAGRAM,
    is_private: false,
    name: 'Landscape',
    updated_at: NOW,
    url: `https://app.caplo.ai/diagrams/${DIAGRAM}`,
};

export const me = {
    api_key: {
        expires_at: null,
        id: DRAFT,
        name: 'CI',
        prefix: 'testpref',
        scopes: ['entities:read', 'entities:write'],
        team: { id: OTHER, name: 'Architects' },
    },
    user_id: USER,
    workspace: { id: ENTITY, name: 'Acme' },
};

export const page = (data: unknown[], cursor: string | null = null, total?: number) => ({
    data,
    has_more: cursor !== null,
    next_cursor: cursor,
    ...(total === undefined ? {} : { total }),
});

/** What the API answers to a create: every item `created`, but `error` for the name "bad". */
export function batchAnswer(items: Array<{ name?: string; type: string }>) {
    const results = items.map((item, index) => ({
        index,
        name: item.name ?? item.type,
        type: item.type,
        ...(item.name === 'bad'
            ? { message: 'Not allowed.', status: 'error' }
            : { id: ENTITY, status: 'created' }),
    }));
    const error = results.filter(({ status }) => status === 'error').length;
    return {
        counts: { created: results.length - error, error, existing: 0, updated: 0 },
        results,
    };
}
