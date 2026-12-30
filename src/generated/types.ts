// Generated from spec/openapi.json by `npm run generate`. Do not edit.

export type BpmnDiagram = {
    entity_bindings: Array<BpmnEntityBinding>;
    /** The Process entity the diagram belongs to. */
    entity_id: string;
    /** Complete self-contained BPMN 2.0 XML, including the DI section. */
    xml: string;
};

export type BpmnEntityBinding = {
    /** BPMN element id from the XML, for example Activity_2. */
    bpmn_element_id: string;
    /** The linked entity. */
    entity_id: string;
    /** The linked entity's name. */
    name: string;
    /** An entity type, as listed by GET /entity-types. New types can appear. */
    type: string;
};

export type Draft = {
    created_at: string;
    /** The user who created the draft. GET /members names them. */
    creator_id: string | null;
    description: string | null;
    id: string;
    /** True for a Personal draft, which only its owner sees. */
    is_private: boolean;
    name: string;
    /** The user who owns the draft. GET /members names them. */
    owner_id: string | null;
    /** The reviewer assigned in Caplo, null on Personal drafts. GET /members names them. */
    reviewer_id: string | null;
    status: "open" | "published";
    updated_at: string;
    /** The user who last changed the draft. GET /members names them. */
    updater_id: string | null;
    /** Absolute URL of the draft in Caplo, where it is reviewed and published. */
    url: string;
};

export type Entity = {
    created_at: string | null;
    /** The user who created the entity. GET /members names them. */
    creator_id: string | null;
    /** Set when the entity is soft-deleted. */
    deleted_at: string | null;
    /** The user who soft-deleted the entity. GET /members names them. */
    deleted_by: string | null;
    id: string;
    name: string;
    /** Stored properties; {} when there are none. */
    properties: Record<string, JsonValue>;
    /** An entity type, as listed by GET /entity-types. New types can appear. */
    type: string;
    updated_at: string | null;
    /** The user who last changed the entity. GET /members names them. */
    updater_id: string | null;
};

export type Error = {
    error: {
        code: string;
        details?: Array<unknown>;
        message: string;
    };
};

/** Any JSON value. */
export type JsonValue = unknown;

export type Relation = {
    created_at: string | null;
    /** The user who created the relation. GET /members names them. */
    creator_id: string | null;
    /** Set when the relation is soft-deleted. */
    deleted_at: string | null;
    /** The user who soft-deleted the relation. GET /members names them. */
    deleted_by: string | null;
    from: string;
    /** An entity type, as listed by GET /entity-types. New types can appear. */
    from_type: string;
    id: string;
    name: string;
    /** Stored properties; {} when there are none. */
    properties: Record<string, JsonValue>;
    to: string;
    /** An entity type, as listed by GET /entity-types. New types can appear. */
    to_type: string;
    /** A relation type, as listed by GET /relation-types. New types can appear. */
    type: string;
    updated_at: string | null;
    /** The user who last changed the relation. GET /members names them. */
    updater_id: string | null;
};

/** A draft that someone reviews and publishes in Caplo, or main. There is no default. */
export type WriteTarget = { draft: string; main?: never } | { draft?: never; main: true };

/** Only rows with exactly this text as the property, such as `'property.owner': 'Sales'`. */
export type PropertyFilters = { [name: `property.${string}`]: string };

/** What the method of each operation takes. The others take nothing. */
export type Params = {
    listMembers: {
        /** Follow the pages to the end, and answer every row at once. */
        all?: boolean;
        /** `next_cursor` from the previous page. Send the same filters with it. Omit for the first page. */
        cursor?: string;
        /** true: also return `total`, the number of rows that match the filters over all pages. Counting takes extra time on large lists, so ask once, on the first page. */
        include_total?: boolean;
        /** Rows per page, 1 to 100. Defaults to 50. */
        limit?: number;
        /** Only these user ids. Repeat id for several, up to 100, to name the ids of a page in one call. */
        id?: string | Array<string>;
    };
    listRelationTypes: {
        /** With to_type: only relation types allowed from this entity type. */
        from_type?: "application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor";
        /** With from_type: only relation types allowed to this entity type. */
        to_type?: "application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor";
    };
    listEntities: {
        /** Read as seen in this draft. */
        draft?: string;
        /** Follow the pages to the end, and answer every row at once. */
        all?: boolean;
        /** `next_cursor` from the previous page. Send the same filters with it. Omit for the first page. */
        cursor?: string;
        /** true: also return `total`, the number of rows that match the filters over all pages. Counting takes extra time on large lists, so ask once, on the first page. */
        include_total?: boolean;
        /** Rows per page, 1 to 100. Defaults to 50. */
        limit?: number;
        /** Only rows changed after this ISO 8601 time, oldest change first, for syncing changes since the last run. Without it, rows come in id order. Follow next_cursor to the end, then keep the largest updated_at you received as the next updated_after. Times are compared at the database's microsecond precision but returned to the millisecond, so the last rows of a run can come again: apply changes idempotently. Send include_deleted=true to see deletions too. */
        updated_after?: string;
        /** Only these entities. Repeat id for several, up to 100, to read them in one call instead of one GET each. */
        id?: string | Array<string>;
        /** true: also return soft-deleted rows, with deleted_at set. Use it with updated_after to sync deletions. */
        include_deleted?: boolean;
        /** Name search, case-insensitive. Every word of one value must appear in the name, in any order. Repeat q for alternatives (full name, acronym, distinctive word), up to 8. Combines with the other filters and keeps the sort order. */
        q?: string | Array<string>;
        /** Only entities of this type. Repeat type for several. */
        type?: "application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor" | Array<"application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor">;
    } & PropertyFilters;
    createEntities: {
        /** One to 100 entities. Send one item to create one entity. */
        entities: Array<{
            name: string;
            properties?: Record<string, JsonValue>;
            type: "application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor";
        }>;
        /** What to do with an item that is already there. skip (default): return it as `existing` and leave it unchanged. merge: merge the item's properties into it as PATCH does (null removes a key); it comes back `updated` when a value changed, else `existing`. */
        on_existing?: "skip" | "merge";
    } & WriteTarget;
    getEntity: {
        id: string;
        /** Read as seen in this draft. */
        draft?: string;
        /** true: return the row even when it is soft-deleted, with deleted_at set. */
        include_deleted?: boolean;
    };
    updateEntity: {
        id: string;
        name?: string;
        properties?: Record<string, JsonValue>;
    } & WriteTarget;
    deleteEntity: {
        id: string;
    } & WriteTarget;
    listRelations: {
        /** Read as seen in this draft. */
        draft?: string;
        /** Follow the pages to the end, and answer every row at once. */
        all?: boolean;
        /** `next_cursor` from the previous page. Send the same filters with it. Omit for the first page. */
        cursor?: string;
        /** true: also return `total`, the number of rows that match the filters over all pages. Counting takes extra time on large lists, so ask once, on the first page. */
        include_total?: boolean;
        /** Rows per page, 1 to 100. Defaults to 50. */
        limit?: number;
        /** Only rows changed after this ISO 8601 time, oldest change first, for syncing changes since the last run. Without it, rows come in id order. Follow next_cursor to the end, then keep the largest updated_at you received as the next updated_after. Times are compared at the database's microsecond precision but returned to the millisecond, so the last rows of a run can come again: apply changes idempotently. Send include_deleted=true to see deletions too. */
        updated_after?: string;
        /** Relations touching this entity in either direction. Repeat entity for several, up to 100. */
        entity?: string | Array<string>;
        from?: string;
        /** Only these relations. Repeat id for several, up to 100, to read them in one call instead of one GET each. */
        id?: string | Array<string>;
        /** true: also return soft-deleted rows, with deleted_at set. Use it with updated_after to sync deletions. */
        include_deleted?: boolean;
        to?: string;
        /** Only relations of this type. Repeat type for several. */
        type?: "association" | "child-of" | "aggregated-by" | "assigned-to" | "realizes" | "specializes" | "accessed-by" | "serves" | "influences" | "triggers" | "flows" | Array<"association" | "child-of" | "aggregated-by" | "assigned-to" | "realizes" | "specializes" | "accessed-by" | "serves" | "influences" | "triggers" | "flows">;
    } & PropertyFilters;
    createRelations: {
        /** What to do with an item that is already there. skip (default): return it as `existing` and leave it unchanged. merge: merge the item's properties into it as PATCH does (null removes a key); it comes back `updated` when a value changed, else `existing`. */
        on_existing?: "skip" | "merge";
        /** One to 100 relations. Send one item to create one relation. */
        relations: Array<{
            /** Entity id, or {type, name}. */
            from: string | {
                name: string;
                type: "application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor";
            };
            /** Omit to reuse a relation of this type between the same entities, or to create one named after the type label. Name relations to keep several of one type apart. */
            name?: string;
            properties?: Record<string, JsonValue>;
            /** Entity id, or {type, name}. */
            to: string | {
                name: string;
                type: "application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor";
            };
            type: "association" | "child-of" | "aggregated-by" | "assigned-to" | "realizes" | "specializes" | "accessed-by" | "serves" | "influences" | "triggers" | "flows";
        }>;
    } & WriteTarget;
    getRelation: {
        id: string;
        /** Read as seen in this draft. */
        draft?: string;
        /** true: return the row even when it is soft-deleted, with deleted_at set. */
        include_deleted?: boolean;
    };
    updateRelation: {
        id: string;
        name?: string;
        properties?: Record<string, JsonValue>;
    } & WriteTarget;
    deleteRelation: {
        id: string;
    } & WriteTarget;
    getEntityDocument: {
        id: string;
        /** Read as seen in this draft. */
        draft?: string;
    };
    putEntityDocument: {
        id: string;
        /** Live optimistic concurrency token. Omit, or send null, for last-write-wins. Ignored on a draft. */
        expected_version?: number | null;
        /** GitHub-flavored Markdown, at most 5 MB. Pipe tables are supported. */
        markdown: string;
    } & WriteTarget;
    deleteEntityDocument: {
        id: string;
    } & WriteTarget;
    getEntityBpmn: {
        id: string;
        /** Read as seen in this draft. */
        draft?: string;
    };
    putEntityBpmn: {
        id: string;
        xml: string;
        /** Every link of the diagram after the write. [] removes them all. */
        entity_bindings: Array<{
            bpmn_element_id: string;
            /** The entity to link. Send it, or type and name. */
            entity_id?: string;
            /** The entity's exact name. With entity_id, it must match. */
            name?: string;
            /** The entity's type. With entity_id, it must match. */
            type?: "application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor";
        }>;
    } & WriteTarget;
    deleteBpmnDiagram: {
        id: string;
    } & WriteTarget;
    listDrafts: {
        /** Follow the pages to the end, and answer every row at once. */
        all?: boolean;
        /** `next_cursor` from the previous page. Send the same filters with it. Omit for the first page. */
        cursor?: string;
        /** true: also return `total`, the number of rows that match the filters over all pages. Counting takes extra time on large lists, so ask once, on the first page. */
        include_total?: boolean;
        /** Rows per page, 1 to 100. Defaults to 50. */
        limit?: number;
        /** Only drafts in this state. Omit for both. */
        status?: "open" | "published";
    };
    createDraft: {
        description?: string | null;
        is_private?: boolean;
        name: string;
    };
    getDraft: {
        id: string;
    };
    deleteDraft: {
        id: string;
    };
    listDiagrams: {
        /** Read as seen in this draft. */
        draft?: string;
        /** Follow the pages to the end, and answer every row at once. */
        all?: boolean;
        /** `next_cursor` from the previous page. Send the same filters with it. Omit for the first page. */
        cursor?: string;
        /** true: also return `total`, the number of rows that match the filters over all pages. Counting takes extra time on large lists, so ask once, on the first page. */
        include_total?: boolean;
        /** Rows per page, 1 to 100. Defaults to 50. */
        limit?: number;
        /** Only diagrams that show this entity, as a shape or inside a BPMN, Mermaid or document card. Reads main: not combined with Caplo-Draft-Id. */
        entity?: string;
        /** Name substring. */
        q?: string;
    };
    getDiagramImage: {
        id: string;
        /** Read as seen in this draft. */
        draft?: string;
        height?: number;
        width?: number;
    };
};

/** What the method of each operation answers. */
export type Responses = {
    getMe: {
        api_key: {
            expires_at: string | null;
            id: string;
            name: string;
            prefix: string;
            scopes: Array<string>;
            team: {
                id: string;
                name: string | null;
            };
        };
        user_id: string;
        workspace: {
            id: string;
            name: string | null;
        };
    };
    listMembers: {
        data: Array<{
            email: string | null;
            /** The user id that creator_id, updater_id and the like hold. */
            id: string;
            /** First and last name. Null when the profile has none. */
            name: string | null;
        }>;
        /** True when another page follows. */
        has_more: boolean;
        /** Pass as `cursor` for the next page. Null on the last page. */
        next_cursor: string | null;
        /** Rows that match the filters over all pages. Only with `include_total=true`. */
        total?: number;
    };
    listEntityTypes: {
        data: Array<{
            /** Name shown in Caplo, such as "Business Actor". */
            label: string;
            /** ArchiMate layer: strategy, business, application, technology, physical, implementation, motivation, other, or non-archi for Caplo-only types. */
            layer: string;
            properties: Array<{
                /** Type-specific settings, such as the options of a select. */
                config: Record<string, unknown> | null;
                /** Example value to write. */
                example: unknown;
                help_text: string | null;
                key: string;
                label: string;
                type: "text" | "hyperlink" | "textarea" | "number" | "currency" | "boolean" | "select" | "multiselect" | "slider" | "date" | "datetime" | "timePeriod" | "dateOrRange" | "User" | "Users" | "entityRef";
                /** JSON Schema of the value to write. */
                value_schema: Record<string, unknown>;
                /** How to write this property. */
                write_help: string;
            }>;
            /** The value to send as an entity `type`. */
            type: string;
        }>;
    };
    listRelationTypes: {
        data: Array<{
            /** Name shown in Caplo, such as "Assigned to". */
            label: string;
            properties: Array<{
                /** Type-specific settings, such as the options of a select. */
                config: Record<string, unknown> | null;
                /** Example value to write. */
                example: unknown;
                help_text: string | null;
                key: string;
                label: string;
                type: "text" | "hyperlink" | "textarea" | "number" | "currency" | "boolean" | "select" | "multiselect" | "slider" | "date" | "datetime" | "timePeriod" | "dateOrRange" | "User" | "Users" | "entityRef";
                /** JSON Schema of the value to write. */
                value_schema: Record<string, unknown>;
                /** How to write this property. */
                write_help: string;
            }>;
            /** With from_type and to_type only. reversed: Caplo stores the relation with from and to swapped. */
            storage_direction?: "as_requested" | "reversed";
            /** The value to send as a relation `type`. */
            type: string;
        }>;
    };
    listEntities: {
        data: Array<Entity>;
        /** True when another page follows. */
        has_more: boolean;
        /** Pass as `cursor` for the next page. Null on the last page. */
        next_cursor: string | null;
        /** Rows that match the filters over all pages. Only with `include_total=true`. */
        total?: number;
    };
    createEntities: {
        counts: {
            created: number;
            error: number;
            existing: number;
            updated: number;
        };
        results: Array<{
            id?: string;
            index: number;
            message?: string;
            name: string;
            /** existing: an entity with this type and name was already there (its id is returned). updated: it was there and on_existing=merge changed its properties. */
            status: "created" | "existing" | "updated" | "error";
            type: string;
        }>;
    };
    getEntity: Entity;
    updateEntity: Entity;
    deleteEntity: void;
    listRelations: {
        data: Array<Relation>;
        /** True when another page follows. */
        has_more: boolean;
        /** Pass as `cursor` for the next page. Null on the last page. */
        next_cursor: string | null;
        /** Rows that match the filters over all pages. Only with `include_total=true`. */
        total?: number;
    };
    createRelations: {
        counts: {
            created: number;
            error: number;
            existing: number;
            updated: number;
        };
        results: Array<{
            id?: string;
            index: number;
            message?: string;
            name?: string;
            reads?: string;
            reversed?: boolean;
            status: "created" | "existing" | "updated" | "error";
            type: string;
        }>;
    };
    getRelation: Relation;
    updateRelation: Relation;
    deleteRelation: void;
    getEntityDocument: {
        entity_id: string;
        /** GitHub-flavored Markdown. */
        markdown: string;
        /** Absolute URL of the document in Caplo. */
        url: string;
        /** Live optimistic concurrency token. Send it back as expected_version. */
        version: number;
    };
    putEntityDocument: {
        entity_id: string;
        /** Absolute URL of the document in Caplo. */
        url: string;
        /** Live optimistic concurrency token. Send it back as expected_version. */
        version: number;
    };
    deleteEntityDocument: void;
    getEntityBpmn: BpmnDiagram;
    putEntityBpmn: BpmnDiagram;
    deleteBpmnDiagram: void;
    listDrafts: {
        data: Array<Draft>;
        /** True when another page follows. */
        has_more: boolean;
        /** Pass as `cursor` for the next page. Null on the last page. */
        next_cursor: string | null;
        /** Rows that match the filters over all pages. Only with `include_total=true`. */
        total?: number;
    };
    createDraft: Draft;
    getDraft: Draft;
    deleteDraft: void;
    listDiagrams: {
        data: Array<{
            description: string | null;
            id: string;
            /** True for a Personal diagram, which only its owner sees. */
            is_private: boolean;
            name: string;
            updated_at: string;
            /** Absolute URL of the diagram in Caplo. */
            url: string;
        }>;
        /** True when another page follows. */
        has_more: boolean;
        /** Pass as `cursor` for the next page. Null on the last page. */
        next_cursor: string | null;
        /** Rows that match the filters over all pages. Only with `include_total=true`. */
        total?: number;
    };
    getDiagramImage: Uint8Array;
};
