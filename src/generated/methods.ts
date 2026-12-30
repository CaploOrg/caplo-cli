// Generated from spec/openapi.json by `npm run generate`. Do not edit.

import type { OperationId } from './operations.ts';
import type { Params, Responses } from './types.ts';

/** Carries out an operation. It has to answer what `Responses` says. */
export type Call = (operationId: OperationId, params?: object) => Promise<any>;

export class Methods {
    readonly #call: Call;

    constructor(call: Call) {
        this.#call = call;
    }

    /**
     * Describe the API key and its workspace
     *
     * Every API key belongs to one workspace. Use this to confirm which workspace and team a key acts in, and which scopes it holds.
     */
    getMe(): Promise<Responses['getMe']> {
        return this.#call('getMe');
    }

    /**
     * List workspace members
     *
     * The people in the workspace, in user id order. Use it to name the `creator_id`, `updater_id`, `deleted_by`, `owner_id` and `reviewer_id` of other responses. Someone who left the workspace is not listed, so their ids stay unnamed.
     */
    listMembers(params?: Params['listMembers']): Promise<Responses['listMembers']> {
        return this.#call('listMembers', params);
    }

    /** List enabled entity types and property schemas */
    listEntityTypes(): Promise<Responses['listEntityTypes']> {
        return this.#call('listEntityTypes');
    }

    /**
     * List enabled relation types and property schemas
     *
     * Send `from_type` and `to_type` to get only the relation types the workspace metamodel allows between those two entity types, each with its `storage_direction`.
     */
    listRelationTypes(params?: Params['listRelationTypes']): Promise<Responses['listRelationTypes']> {
        return this.#call('listRelationTypes', params);
    }

    /**
     * List, search and sync entities
     *
     * Search by name with `q` before creating an entity. Read up to 100 known entities at once with repeated `id`. To sync changes, send `updated_after` with the time of your last run and `include_deleted=true`. Filter on stored properties with `property.<key>=<value>` (exact text match; repeat for different keys). Example: `property.source_repository=acme/api`.
     */
    listEntities(params?: Params['listEntities']): Promise<Responses['listEntities']> {
        return this.#call('listEntities', params);
    }

    /**
     * Create or merge up to 100 entities
     *
     * On main or in a draft. An entity is identified by its type and name. Each item gets its own result: `created`, `existing` (the type and name are taken; its id is returned), `updated` (with `on_existing=merge`, its properties changed) or `error`. One failed item does not stop the rest, so the call answers 200 even when items fail: check `counts.error`. A soft-deleted match is restored on its id. The call is safe to repeat.
     *
     * More than 100 are sent in several calls. When one fails, the earlier ones are done.
     */
    createEntities(params: Params['createEntities']): Promise<Responses['createEntities']> {
        return this.#call('createEntities', params);
    }

    /**
     * Get entity
     *
     * Answers 404 for a soft-deleted entity unless `include_deleted=true`. Read many entities at once with GET /entities and repeated `id`.
     */
    getEntity(params: Params['getEntity']): Promise<Responses['getEntity']> {
        return this.#call('getEntity', params);
    }

    /**
     * Update entity
     *
     * Properties are merged into the stored ones; null removes a key.
     */
    updateEntity(params: Params['updateEntity']): Promise<Responses['updateEntity']> {
        return this.#call('updateEntity', params);
    }

    /**
     * Soft-delete entity
     *
     * Also soft-deletes its relations. Deleting an entity that is already deleted answers 204 too, so a retry is safe.
     */
    deleteEntity(params: Params['deleteEntity']): Promise<Responses['deleteEntity']> {
        return this.#call('deleteEntity', params);
    }

    /**
     * List, search and sync relations
     *
     * Read up to 100 known relations at once with repeated `id`. To sync changes, send `updated_after` with the time of your last run and `include_deleted=true`. Filter on stored properties with `property.<key>=<value>` (exact text match; repeat for different keys). Example: `property.source_repository=acme/api`.
     */
    listRelations(params?: Params['listRelations']): Promise<Responses['listRelations']> {
        return this.#call('listRelations', params);
    }

    /**
     * Create or merge up to 100 relations
     *
     * On main or in a draft. Endpoints are entity ids or `{type, name}`; in a draft, a name may point at an entity created earlier in that draft. Relations are stored in their canonical direction: `reversed` says when from and to were swapped, and `reads` says how the stored relation reads. Each item gets its own result: `created`, `existing` (this relation is already there; its id is returned), `updated` (with `on_existing=merge`, its properties changed) or `error`. One failed item does not stop the rest, so the call answers 200 even when items fail: check `counts.error`.
     *
     * More than 100 are sent in several calls. When one fails, the earlier ones are done.
     */
    createRelations(params: Params['createRelations']): Promise<Responses['createRelations']> {
        return this.#call('createRelations', params);
    }

    /**
     * Get relation
     *
     * Answers 404 for a soft-deleted relation unless `include_deleted=true`. Read many relations at once with GET /relations and repeated `id`.
     */
    getRelation(params: Params['getRelation']): Promise<Responses['getRelation']> {
        return this.#call('getRelation', params);
    }

    /**
     * Update relation
     *
     * Properties are merged into the stored ones; null removes a key.
     */
    updateRelation(params: Params['updateRelation']): Promise<Responses['updateRelation']> {
        return this.#call('updateRelation', params);
    }

    /**
     * Soft-delete relation
     *
     * Deleting a relation that is already deleted answers 204 too, so a retry is safe.
     */
    deleteRelation(params: Params['deleteRelation']): Promise<Responses['deleteRelation']> {
        return this.#call('deleteRelation', params);
    }

    /**
     * Get entity document
     *
     * The document linked to an entity, as GitHub-flavored Markdown. Returns 404 when the entity is missing or soft-deleted, or has no saved document.
     */
    getEntityDocument(params: Params['getEntityDocument']): Promise<Responses['getEntityDocument']> {
        return this.#call('getEntityDocument', params);
    }

    /**
     * Create or replace entity document
     *
     * Create or replace the document linked to an entity. Send GitHub-flavored Markdown. Optional expected_version locks a live write; omit it for last-write-wins. Draft saves ignore expected_version.
     */
    putEntityDocument(params: Params['putEntityDocument']): Promise<Responses['putEntityDocument']> {
        return this.#call('putEntityDocument', params);
    }

    /**
     * Delete entity document
     *
     * Tombstone the document linked to an entity. The entity remains.
     */
    deleteEntityDocument(params: Params['deleteEntityDocument']): Promise<Responses['deleteEntityDocument']> {
        return this.#call('deleteEntityDocument', params);
    }

    /**
     * Get Process BPMN diagram
     *
     * The stored BPMN 2.0 XML of a Process entity in `xml` and its repository links in `entity_bindings`. The path id is the Process entity id. Returns 404 when the entity is missing, soft-deleted or not a process, or has no BPMN diagram.
     *
     * Links are only in `entity_bindings`, each with the linked entity's `entity_id`, `type` and `name`; `xml` keeps Caplo's `caplo:taskLink` extension for task URLs. `entity_bindings` include links to entities that are unapproved or soft-deleted. Sending `xml` and `entity_bindings` back to PUT unchanged keeps the diagram as it is.
     */
    getEntityBpmn(params: Params['getEntityBpmn']): Promise<Responses['getEntityBpmn']> {
        return this.#call('getEntityBpmn', params);
    }

    /**
     * Create or replace Process BPMN diagram
     *
     * Create or replace the BPMN diagram of an existing Process entity; create the Process with POST /entities first. The path id is the Process entity id. Returns 404 when the entity is missing or is not a process, and 200 on both create and replace. Writes are last-write-wins.
     *
     * `xml` is complete BPMN 2.0 XML, including the DI section (`bpmndi:BPMNDiagram`, `bpmndi:BPMNPlane`, shapes, edges and bounds), and every element the DI section refers to must exist in the process. To change a diagram, start from the `xml` GET returns and keep its `caplo:taskLink` extensions.
     *
     * `entity_bindings` replaces the diagram's links: after the write, the links are exactly this list, so send every link to keep and `[]` for none. Each item links a task, lane or pool participant to a repository entity: `{ bpmn_element_id, entity_id }` or `{ bpmn_element_id, type, name }`, where `bpmn_element_id` is the element's id in `xml` and `entity_id`, or `type` and `name` exactly, name an existing entity. An item as GET returns it, with all three, works too: `type` and `name` must then be the entity's. The write fails with 400 when an item names an element that is not a task, lane or participant in `xml`, links one element twice, names an entity that does not exist, or sends a `type` or `name` that is not its `entity_id`'s, and when `xml` carries `caplo:entityRef` nodes. A task keeps its own `name` as the step label; a lane or participant takes the linked entity's name.
     *
     * This writes the Process's repository BPMN only. It does not change any diagram shape that shows it.
     */
    putEntityBpmn(params: Params['putEntityBpmn']): Promise<Responses['putEntityBpmn']> {
        return this.#call('putEntityBpmn', params);
    }

    /**
     * Delete the BPMN diagram of a Process
     *
     * Soft-delete the BPMN diagram of a Process entity. The Process stays; DELETE /entities/{id} removes both. Returns 404 when the entity is missing or is not a process.
     */
    deleteBpmnDiagram(params: Params['deleteBpmnDiagram']): Promise<Responses['deleteBpmnDiagram']> {
        return this.#call('deleteBpmnDiagram', params);
    }

    /**
     * List drafts
     *
     * Most recently changed first.
     */
    listDrafts(params?: Params['listDrafts']): Promise<Responses['listDrafts']> {
        return this.#call('listDrafts', params);
    }

    /**
     * Create draft
     *
     * Send `Caplo-Draft-Id` with the returned id to write into the draft. Share its `url` with whoever reviews and publishes it in Caplo.
     */
    createDraft(params: Params['createDraft']): Promise<Responses['createDraft']> {
        return this.#call('createDraft', params);
    }

    /** Get draft */
    getDraft(params: Params['getDraft']): Promise<Responses['getDraft']> {
        return this.#call('getDraft', params);
    }

    /**
     * Delete draft
     *
     * Discard an open draft and every change in it, for example one a run opened and then found nothing to change in. Only the draft's owner can delete it. Answers 409 for a published draft.
     */
    deleteDraft(params: Params['deleteDraft']): Promise<Responses['deleteDraft']> {
        return this.#call('deleteDraft', params);
    }

    /**
     * List diagrams
     *
     * Most recently changed first. Send `entity` for the diagrams that show that entity, for example to link an application page to its diagrams.
     */
    listDiagrams(params?: Params['listDiagrams']): Promise<Responses['listDiagrams']> {
        return this.#call('listDiagrams', params);
    }

    /**
     * Diagram image (PNG)
     *
     * The saved diagram. Without width or height: the cached image, with an ETag (send If-None-Match for 304). width and height (up to 2400) render it to fit that box. Answers 404 for a deleted diagram.
     */
    getDiagramImage(params: Params['getDiagramImage']): Promise<Responses['getDiagramImage']> {
        return this.#call('getDiagramImage', params);
    }
}
