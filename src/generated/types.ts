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

/** What each operation takes as its body. The others take none. */
export type RequestBodies = {
    createEntities: {
        /** One to 100 entities. Send one item to create one entity. */
        entities: Array<{
            name: string;
            properties?: Record<string, JsonValue>;
            type: "application" | "capability" | "process" | "valueStream" | "dataObject" | "workPackage" | "businessActor" | "businessService" | "businessObject" | "goal" | "outcome" | "facility" | "applicationService" | "applicationInterface" | "itInfrastructure" | "resource" | "courseOfAction" | "deliverable" | "implementationEvent" | "plateau" | "gap" | "businessRole" | "businessCollaboration" | "businessInterface" | "businessFunction" | "businessInteraction" | "businessEvent" | "contract" | "representation" | "product" | "applicationCollaboration" | "applicationFunction" | "applicationInteraction" | "applicationProcess" | "applicationEvent" | "device" | "systemSoftware" | "technologyCollaboration" | "technologyInterface" | "path" | "communicationNetwork" | "technologyFunction" | "technologyProcess" | "technologyInteraction" | "technologyEvent" | "technologyService" | "artifact" | "equipment" | "distributionNetwork" | "material" | "stakeholder" | "driver" | "assessment" | "principle" | "requirement" | "constraint" | "meaning" | "value" | "location" | "grouping" | "vendor";
        }>;
        /** What to do with an item that is already there. skip (default): return it as `existing` and leave it unchanged. merge: merge the item's properties into it as PATCH does (null removes a key); it comes back `updated` when a value changed, else `existing`. */
        on_existing?: "skip" | "merge";
    };
    updateEntity: {
        name?: string;
        properties?: Record<string, JsonValue>;
    };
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
    };
    updateRelation: {
        name?: string;
        properties?: Record<string, JsonValue>;
    };
    putEntityDocument: {
        /** Live optimistic concurrency token. Omit, or send null, for last-write-wins. Ignored on a draft. */
        expected_version?: number | null;
        /** GitHub-flavored Markdown, at most 5 MB. Pipe tables are supported. */
        markdown: string;
    };
    putEntityBpmn: {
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
    };
    createDraft: {
        description?: string | null;
        is_private?: boolean;
        name: string;
    };
};

/** What each operation answers. The others answer no JSON. */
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
    getEntityBpmn: BpmnDiagram;
    putEntityBpmn: BpmnDiagram;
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
};
