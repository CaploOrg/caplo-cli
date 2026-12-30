// Generated from spec/openapi.json by `npm run generate`. Do not edit.

export interface Operation {
    readonly method: string;
    readonly path: string;
    readonly query: ReadonlyArray<{
        readonly name: string;
        /** `list` repeats, `flag` is sent as `true`, `value` is sent as given. */
        readonly kind: 'flag' | 'list' | 'value';
    }>;
    /** `read` may read through a draft; `write` must name a draft or main. */
    readonly draft: 'none' | 'read' | 'write';
    readonly response: 'json' | 'none' | 'png';
}

export const operations = {
    "getMe": {
        "method": "GET",
        "path": "/me",
        "query": [],
        "draft": "none",
        "response": "json"
    },
    "listMembers": {
        "method": "GET",
        "path": "/members",
        "query": [
            {
                "name": "cursor",
                "kind": "value"
            },
            {
                "name": "include_total",
                "kind": "flag"
            },
            {
                "name": "limit",
                "kind": "value"
            },
            {
                "name": "id",
                "kind": "list"
            }
        ],
        "draft": "none",
        "response": "json"
    },
    "listEntityTypes": {
        "method": "GET",
        "path": "/entity-types",
        "query": [],
        "draft": "none",
        "response": "json"
    },
    "listRelationTypes": {
        "method": "GET",
        "path": "/relation-types",
        "query": [
            {
                "name": "from_type",
                "kind": "value"
            },
            {
                "name": "to_type",
                "kind": "value"
            }
        ],
        "draft": "none",
        "response": "json"
    },
    "listEntities": {
        "method": "GET",
        "path": "/entities",
        "query": [
            {
                "name": "cursor",
                "kind": "value"
            },
            {
                "name": "include_total",
                "kind": "flag"
            },
            {
                "name": "limit",
                "kind": "value"
            },
            {
                "name": "updated_after",
                "kind": "value"
            },
            {
                "name": "id",
                "kind": "list"
            },
            {
                "name": "include_deleted",
                "kind": "flag"
            },
            {
                "name": "q",
                "kind": "list"
            },
            {
                "name": "type",
                "kind": "list"
            }
        ],
        "draft": "read",
        "response": "json"
    },
    "createEntities": {
        "method": "POST",
        "path": "/entities",
        "query": [],
        "draft": "write",
        "response": "json"
    },
    "getEntity": {
        "method": "GET",
        "path": "/entities/{id}",
        "query": [
            {
                "name": "include_deleted",
                "kind": "flag"
            }
        ],
        "draft": "read",
        "response": "json"
    },
    "updateEntity": {
        "method": "PATCH",
        "path": "/entities/{id}",
        "query": [],
        "draft": "write",
        "response": "json"
    },
    "deleteEntity": {
        "method": "DELETE",
        "path": "/entities/{id}",
        "query": [],
        "draft": "write",
        "response": "none"
    },
    "listRelations": {
        "method": "GET",
        "path": "/relations",
        "query": [
            {
                "name": "cursor",
                "kind": "value"
            },
            {
                "name": "include_total",
                "kind": "flag"
            },
            {
                "name": "limit",
                "kind": "value"
            },
            {
                "name": "updated_after",
                "kind": "value"
            },
            {
                "name": "entity",
                "kind": "list"
            },
            {
                "name": "from",
                "kind": "value"
            },
            {
                "name": "id",
                "kind": "list"
            },
            {
                "name": "include_deleted",
                "kind": "flag"
            },
            {
                "name": "to",
                "kind": "value"
            },
            {
                "name": "type",
                "kind": "list"
            }
        ],
        "draft": "read",
        "response": "json"
    },
    "createRelations": {
        "method": "POST",
        "path": "/relations",
        "query": [],
        "draft": "write",
        "response": "json"
    },
    "getRelation": {
        "method": "GET",
        "path": "/relations/{id}",
        "query": [
            {
                "name": "include_deleted",
                "kind": "flag"
            }
        ],
        "draft": "read",
        "response": "json"
    },
    "updateRelation": {
        "method": "PATCH",
        "path": "/relations/{id}",
        "query": [],
        "draft": "write",
        "response": "json"
    },
    "deleteRelation": {
        "method": "DELETE",
        "path": "/relations/{id}",
        "query": [],
        "draft": "write",
        "response": "none"
    },
    "getEntityDocument": {
        "method": "GET",
        "path": "/entities/{id}/document",
        "query": [],
        "draft": "read",
        "response": "json"
    },
    "putEntityDocument": {
        "method": "PUT",
        "path": "/entities/{id}/document",
        "query": [],
        "draft": "write",
        "response": "json"
    },
    "deleteEntityDocument": {
        "method": "DELETE",
        "path": "/entities/{id}/document",
        "query": [],
        "draft": "write",
        "response": "none"
    },
    "getEntityBpmn": {
        "method": "GET",
        "path": "/entities/{id}/bpmn",
        "query": [],
        "draft": "read",
        "response": "json"
    },
    "putEntityBpmn": {
        "method": "PUT",
        "path": "/entities/{id}/bpmn",
        "query": [],
        "draft": "write",
        "response": "json"
    },
    "deleteBpmnDiagram": {
        "method": "DELETE",
        "path": "/entities/{id}/bpmn",
        "query": [],
        "draft": "write",
        "response": "none"
    },
    "listDrafts": {
        "method": "GET",
        "path": "/drafts",
        "query": [
            {
                "name": "cursor",
                "kind": "value"
            },
            {
                "name": "include_total",
                "kind": "flag"
            },
            {
                "name": "limit",
                "kind": "value"
            },
            {
                "name": "status",
                "kind": "value"
            }
        ],
        "draft": "none",
        "response": "json"
    },
    "createDraft": {
        "method": "POST",
        "path": "/drafts",
        "query": [],
        "draft": "none",
        "response": "json"
    },
    "getDraft": {
        "method": "GET",
        "path": "/drafts/{id}",
        "query": [],
        "draft": "none",
        "response": "json"
    },
    "deleteDraft": {
        "method": "DELETE",
        "path": "/drafts/{id}",
        "query": [],
        "draft": "none",
        "response": "none"
    },
    "listDiagrams": {
        "method": "GET",
        "path": "/diagrams",
        "query": [
            {
                "name": "cursor",
                "kind": "value"
            },
            {
                "name": "include_total",
                "kind": "flag"
            },
            {
                "name": "limit",
                "kind": "value"
            },
            {
                "name": "entity",
                "kind": "value"
            },
            {
                "name": "q",
                "kind": "value"
            }
        ],
        "draft": "read",
        "response": "json"
    },
    "getDiagramImage": {
        "method": "GET",
        "path": "/diagrams/{id}/image.png",
        "query": [
            {
                "name": "height",
                "kind": "value"
            },
            {
                "name": "width",
                "kind": "value"
            }
        ],
        "draft": "read",
        "response": "png"
    }
} as const satisfies Record<string, Operation>;

export type OperationId = keyof typeof operations;
