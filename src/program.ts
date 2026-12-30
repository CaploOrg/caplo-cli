import { Command, Option } from 'commander';

import { type BatchResponse, createAll } from './batch.ts';
import { type CallOptions, CaploClient, type Page } from './client.ts';
import {
    checkApiKey,
    configFile,
    loginUrl,
    readCredentials,
    removeLogin,
    saveLogin,
} from './config.ts';
import { CliError, UsageError } from './errors.ts';
import {
    addOperationFlags,
    callOptions,
    type Flags,
    propertyFilters,
    repeatable,
} from './flags.ts';
import { type Operation, type OperationId, operations } from './generated/operations.ts';
import {
    type JsonObject,
    parseEndpoint,
    parseId,
    parseProperties,
    readBatch,
    readJson,
    readJsonObject,
    readText,
} from './input.ts';
import {
    type Column,
    note,
    printJson,
    printRecord,
    printTable,
    requireBinaryTarget,
    writeBytes,
    writeText,
} from './output.ts';
import { askSecret, confirm } from './prompt.ts';
import { version } from './version.ts';

type Row = Record<string, unknown>;

const column = (header: string, key = header.toLowerCase(), flex = false): Column<Row> => ({
    flex,
    header,
    value: row => row[key],
});

const BATCH_COLUMNS: Array<Column<Row>> = [
    column('STATUS'),
    column('ID'),
    column('TYPE'),
    column('NAME', 'name', true),
    column('MESSAGE', 'message', true),
];

function createClient(): CaploClient {
    const { apiKey, url } = readCredentials();
    return new CaploClient({ apiKey, notify: note, url });
}

/** " in draft <id>", for the messages about a write. */
function where({ draft }: CallOptions): string {
    return draft ? ` in draft ${draft}` : '';
}

/** The body fields shared by create and update, from flags. */
function propertiesOf(flags: Flags): JsonObject | undefined {
    return parseProperties(
        (flags.property as string[] | undefined) ?? [],
        (flags.propertyJson as string[] | undefined) ?? []
    );
}

/** Refuses `--file` next to flags that say the same thing. */
function refuseWithFile(flags: Flags, names: Record<string, string>): void {
    const given = Object.keys(names).filter(name => flags[name] !== undefined);
    if (given.length > 0) {
        throw new UsageError(
            `--file can't be combined with ${given.map(name => names[name]).join(', ')}.`
        );
    }
}

/** Builds the command tree. `covered` collects the operations it calls, for the tests. */
export function buildProgram(covered = new Set<OperationId>()): Command {
    const program = new Command('caplo')
        .description(
            'Work with your Caplo workspace (caplo.ai) from the command line.\nThe API key decides which workspace that is.'
        )
        .version(version, '-v, --version')
        .showHelpAfterError('Add --help for the options.')
        .exitOverride()
        .addHelpText(
            'after',
            `
Examples:
  caplo login
  caplo entities list --type application --search "customer portal"
  caplo drafts create --name "CMDB sync"
  caplo entities create --file entities.json --on-existing merge --draft <id>
  caplo documents get <entity-id> --file page.md

Environment:
  CAPLO_AI_API_KEY  API key to use instead of the saved one
  CAPLO_AI_URL      address of Caplo, https://app.caplo.ai by default

Exit codes:
  0  done
  1  failed, also when some items of a batch failed
  2  wrong usage
  3  no API key, or one that is invalid, revoked or expired
  4  the API key lacks a permission`
        );

    /** A command that calls one operation, with the flags that operation takes. */
    const operationCommand = (
        parent: Command,
        name: string,
        operationId: OperationId,
        description: string,
        { idName = 'id', options = [] }: { idName?: string; options?: Option[] } = {}
    ): Command => {
        const operation: Operation = operations[operationId];
        covered.add(operationId);
        const command = parent.command(name).description(description);
        if (operation.path.includes('{id}')) {
            command.argument(`<${idName}>`);
        }
        addOperationFlags(command, operationId, options);
        if (operation.response === 'json') {
            command.option('--json', 'print the answer of the API as JSON');
        }
        return command;
    };

    /** A list with pages. */
    const listCommand = (
        parent: Command,
        operationId: OperationId,
        description: string,
        columns: Array<Column<Row>>,
        own: Option[] = []
    ): Command =>
        operationCommand(parent, 'list', operationId, description, {
            options: [new Option('--all', 'follow the pages to the end'), ...own],
        }).action(async (flags: Flags) => {
            const options = callOptions(operationId, flags);
            options.query?.push(...propertyFilters(flags.property as string[] | undefined));
            const client = createClient();
            const page = flags.all
                ? await client.allPages<Row>(operationId, options)
                : await client.json<Page<Row>>(operationId, options);
            if (flags.json) {
                printJson(page);
                return;
            }
            printTable(page.data, columns);
            if (page.total !== undefined) {
                note(`${page.total} in total`);
            }
            if (page.has_more) {
                note(`There are more rows. Add --all, or --cursor ${page.next_cursor}`);
            }
        });

    const getCommand = (
        parent: Command,
        operationId: OperationId,
        description: string,
        idName: string
    ): Command =>
        operationCommand(parent, 'get', operationId, description, { idName }).action(
            async (id: string, flags: Flags) => {
                const options = callOptions(operationId, flags, id);
                printResult(await createClient().json<Row>(operationId, options), flags);
            }
        );

    const deleteCommand = (
        parent: Command,
        operationId: OperationId,
        description: string,
        noun: string,
        idName: string
    ): Command =>
        operationCommand(parent, 'delete', operationId, description, { idName }).action(
            async (id: string, flags: Flags) => {
                const options = callOptions(operationId, flags, id);
                await createClient().run(operationId, options);
                note(`Deleted ${noun} ${options.id}${where(options)}`);
            }
        );

    const updateCommand = (
        parent: Command,
        operationId: OperationId,
        description: string,
        idName: string
    ): Command =>
        operationCommand(parent, 'update', operationId, description, {
            idName,
            options: [
                new Option('--name <name>', 'new name'),
                repeatable('--property <key=text>', 'set a property to a text'),
                repeatable(
                    '--property-json <key=json>',
                    'set a property to a JSON value; null removes it'
                ),
                new Option(
                    '--file <path>',
                    'read {"name", "properties"} from a JSON file, - for stdin'
                ),
            ],
        }).action(async (id: string, flags: Flags) => {
            const options = callOptions(operationId, flags, id);
            let body: JsonObject;
            if (flags.file !== undefined) {
                refuseWithFile(flags, {
                    name: '--name',
                    property: '--property',
                    propertyJson: '--property-json',
                });
                body = await readJsonObject(flags.file as string);
            } else {
                body = definedOnly({ name: flags.name, properties: propertiesOf(flags) });
                if (Object.keys(body).length === 0) {
                    throw new UsageError(
                        'Nothing to change. Add --name, --property, --property-json or --file.'
                    );
                }
            }
            printResult(await createClient().json<Row>(operationId, { ...options, body }), flags);
        });

    /** One item from flags, or any number from a file. */
    const createCommand = (
        parent: Command,
        key: 'entities' | 'relations',
        description: string,
        itemOptions: Option[],
        itemOf: (flags: Flags) => JsonObject
    ): Command => {
        const operationId = key === 'entities' ? 'createEntities' : 'createRelations';
        const fromFlags = [
            ...itemOptions,
            repeatable('--property <key=text>', 'set a property to a text'),
            repeatable('--property-json <key=json>', 'set a property to a JSON value'),
        ];
        return operationCommand(parent, 'create', operationId, description, {
            options: [
                ...fromFlags,
                new Option(
                    '--file <path>',
                    `read any number of ${key} from a JSON file, - for stdin`
                ),
                new Option(
                    '--on-existing <action>',
                    'when it is already there: skip leaves it, merge adds the properties (default: skip)'
                ).choices(['skip', 'merge']),
            ],
        }).action(async (flags: Flags) => {
            const options = callOptions(operationId, flags);
            let items: unknown[];
            let onExisting = flags.onExisting as string | undefined;
            if (flags.file !== undefined) {
                refuseWithFile(
                    flags,
                    Object.fromEntries(
                        fromFlags.map(option => [option.attributeName(), option.long ?? ''])
                    )
                );
                const batch = await readBatch(flags.file as string, key);
                items = batch.items;
                onExisting ??= batch.onExisting;
            } else {
                items = [definedOnly({ ...itemOf(flags), properties: propertiesOf(flags) })];
            }
            const { failure, ...response } = await createAll(
                createClient(),
                key,
                items,
                onExisting,
                options
            );
            if (failure === undefined) {
                reportBatch(response, flags, options);
                return;
            }
            if (response.results.length > 0) {
                reportBatch(response, flags, options);
                note(
                    `Stopped after ${response.results.length} of ${items.length}. Running the same command again is safe.`
                );
            }
            throw failure;
        });
    };

    program
        .command('login')
        .description('Save an API key, from a prompt or from stdin')
        .addHelpText(
            'after',
            `
A workspace admin makes keys in Caplo under Settings > API keys.
The key is saved in ${configFile()}, readable by you only.`
        )
        .action(async () => {
            const url = loginUrl();
            const apiKey = checkApiKey(
                process.stdin.isTTY
                    ? await askSecret(`API key for ${url} (hidden): `)
                    : await readText('-')
            );
            const me = await new CaploClient({ apiKey, notify: note, url }).json<{
                api_key: { name: string };
                workspace: { id: string; name: string | null };
            }>('getMe');
            const file = saveLogin({ apiKey, url });
            note(
                `Logged in to workspace ${me.workspace.name ?? me.workspace.id} with key "${me.api_key.name}".`
            );
            note(`Saved ${file}`);
            if (process.env.CAPLO_AI_API_KEY) {
                note('CAPLO_AI_API_KEY is set and is used instead of the saved key.');
            }
        });

    program
        .command('logout')
        .description('Remove the saved API key from this computer')
        .action(() => {
            note(
                removeLogin()
                    ? 'Removed the saved API key. It still works until it is revoked in Caplo.'
                    : 'There is no saved API key.'
            );
        });

    operationCommand(
        program,
        'whoami',
        'getMe',
        'Show the workspace, team and scopes of the API key'
    ).action(async (flags: Flags) => {
        const { source, url } = readCredentials();
        const me = await createClient().json<Row>('getMe');
        if (flags.json) {
            printJson(me);
            return;
        }
        printRecord({
            ...me,
            key_from: source === 'saved' ? configFile() : 'CAPLO_AI_API_KEY',
            url,
        });
    });

    const entities = program.command('entities').description('Find, create and change entities');
    listCommand(
        entities,
        'listEntities',
        'List, search and filter entities',
        [
            column('ID'),
            column('TYPE'),
            column('NAME', 'name', true),
            column('UPDATED', 'updated_at'),
        ],
        [repeatable('--property <key=value>', 'only rows with this property value')]
    );
    getCommand(entities, 'getEntity', 'Show one entity', 'entity-id');
    createCommand(
        entities,
        'entities',
        'Create entities, or merge into those that exist',
        [
            new Option('--type <type>', 'entity type, see `caplo entity-types list`'),
            new Option('--name <name>', 'name of the entity'),
        ],
        ({ name, type }) => {
            if (type === undefined || name === undefined) {
                throw new UsageError('Give --type and --name, or --file.');
            }
            return { name, type };
        }
    );
    updateCommand(
        entities,
        'updateEntity',
        'Change the name or properties of an entity',
        'entity-id'
    );
    deleteCommand(
        entities,
        'deleteEntity',
        'Delete an entity and its relations',
        'entity',
        'entity-id'
    );

    const relations = program.command('relations').description('Find, create and change relations');
    listCommand(
        relations,
        'listRelations',
        'List and filter relations',
        [
            column('ID'),
            column('TYPE'),
            column('NAME', 'name', true),
            column('FROM'),
            column('TO'),
            column('UPDATED', 'updated_at'),
        ],
        [repeatable('--property <key=value>', 'only rows with this property value')]
    );
    getCommand(relations, 'getRelation', 'Show one relation', 'relation-id');
    createCommand(
        relations,
        'relations',
        'Create relations, or merge into those that exist',
        [
            new Option('--from <entity>', 'entity id, or type:name such as application:CRM'),
            new Option('--to <entity>', 'entity id, or type:name'),
            new Option('--type <type>', 'relation type, see `caplo relation-types list`'),
            new Option('--name <name>', 'name, to keep several of one type apart'),
        ],
        ({ from, name, to, type }) => {
            if (type === undefined || from === undefined || to === undefined) {
                throw new UsageError('Give --from, --to and --type, or --file.');
            }
            return {
                from: parseEndpoint(from as string),
                name,
                to: parseEndpoint(to as string),
                type,
            };
        }
    );
    updateCommand(
        relations,
        'updateRelation',
        'Change the name or properties of a relation',
        'relation-id'
    );
    deleteCommand(relations, 'deleteRelation', 'Delete a relation', 'relation', 'relation-id');

    const documents = program
        .command('documents')
        .description('Read and write the Markdown document of an entity');
    operationCommand(documents, 'get', 'getEntityDocument', 'Print the document as Markdown', {
        idName: 'entity-id',
        options: [new Option('--file <path>', 'save the Markdown to this file')],
    }).action(async (id: string, flags: Flags) => {
        refuseJsonWithFile(flags);
        const options = callOptions('getEntityDocument', flags, id);
        const document = await createClient().json<{ markdown: string }>(
            'getEntityDocument',
            options
        );
        if (flags.json) {
            printJson(document);
        } else {
            await writeText(document.markdown, flags.file as string | undefined);
        }
    });
    operationCommand(
        documents,
        'put',
        'putEntityDocument',
        'Create or replace the document from Markdown',
        {
            idName: 'entity-id',
            options: [
                new Option('--file <path>', 'Markdown file, - for stdin').makeOptionMandatory(),
                new Option(
                    '--expected-version <number>',
                    'fail when the document on main has another version by now'
                ),
            ],
        }
    ).action(async (id: string, flags: Flags) => {
        const options = callOptions('putEntityDocument', flags, id);
        const expectedVersion = parseVersion(flags.expectedVersion as string | undefined);
        const markdown = await readText(flags.file as string);
        const body = definedOnly({ expected_version: expectedVersion, markdown });
        printResult(
            await createClient().json<Row>('putEntityDocument', { ...options, body }),
            flags
        );
    });
    deleteCommand(
        documents,
        'deleteEntityDocument',
        'Delete the document and keep the entity',
        'the document of entity',
        'entity-id'
    );

    const bpmn = program
        .command('bpmn')
        .description('Read and write the BPMN diagram of a process');
    operationCommand(bpmn, 'get', 'getEntityBpmn', 'Print the diagram as BPMN XML', {
        idName: 'process-id',
        options: [new Option('--file <path>', 'save the XML to this file')],
    })
        .addHelpText(
            'after',
            '\nThe XML does not hold the links to entities. --json prints both, as `bpmn put --file` takes them.'
        )
        .action(async (id: string, flags: Flags) => {
            refuseJsonWithFile(flags);
            const options = callOptions('getEntityBpmn', flags, id);
            const diagram = await createClient().json<{ entity_bindings: unknown[]; xml: string }>(
                'getEntityBpmn',
                options
            );
            if (flags.json) {
                printJson(diagram);
                return;
            }
            await writeText(diagram.xml, flags.file as string | undefined);
            if (diagram.entity_bindings.length > 0) {
                note(
                    `Entity links left out: ${diagram.entity_bindings.length}. Use --json to get them too.`
                );
            }
        });
    operationCommand(
        bpmn,
        'put',
        'putEntityBpmn',
        'Create or replace the diagram and its entity links',
        {
            idName: 'process-id',
            options: [
                new Option(
                    '--file <path>',
                    'JSON file with "xml" and "entity_bindings", - for stdin'
                ),
                new Option('--xml <path>', 'BPMN 2.0 XML file, - for stdin'),
                new Option(
                    '--bindings <path>',
                    'with --xml: JSON file with the list of entity links'
                ),
                new Option('--no-bindings', 'with --xml: remove every entity link'),
            ],
        }
    ).action(async (id: string, flags: Flags) => {
        const options = callOptions('putEntityBpmn', flags, id);
        const body = await bpmnBody(flags);
        const saved = await createClient().json<{ entity_bindings: unknown[] }>('putEntityBpmn', {
            ...options,
            body,
        });
        if (flags.json) {
            printJson(saved);
        } else {
            note(
                `Saved the diagram of process ${options.id}${where(options)}. Entity links: ${saved.entity_bindings.length}`
            );
        }
    });
    deleteCommand(
        bpmn,
        'deleteBpmnDiagram',
        'Delete the diagram and keep the process',
        'the diagram of process',
        'process-id'
    );

    const drafts = program
        .command('drafts')
        .description('Open and discard drafts. Publishing one is done in Caplo.');
    listCommand(drafts, 'listDrafts', 'List drafts, last changed first', [
        column('ID'),
        column('STATUS'),
        column('NAME', 'name', true),
        column('UPDATED', 'updated_at'),
        column('URL'),
    ]);
    getCommand(drafts, 'getDraft', 'Show one draft', 'draft-id');
    operationCommand(drafts, 'create', 'createDraft', 'Open a draft to write into', {
        options: [
            new Option('--name <name>', 'name of the draft').makeOptionMandatory(),
            new Option('--description <text>', 'what the draft is for'),
            new Option('--private', 'make it a Personal draft, which only its owner sees'),
        ],
    }).action(async (flags: Flags) => {
        const { description, name, private: isPrivate } = flags;
        const body = definedOnly({ description, is_private: isPrivate, name });
        printResult(await createClient().json<Row>('createDraft', { body }), flags);
    });
    operationCommand(
        drafts,
        'delete',
        'deleteDraft',
        'Discard an open draft and every change in it',
        { idName: 'draft-id', options: [new Option('-y, --yes', "don't ask first")] }
    ).action(async (draftId: string, flags: Flags) => {
        const id = parseId(draftId);
        if (!flags.yes && !process.stdin.isTTY) {
            throw new UsageError(
                'This discards every change in the draft. Add --yes to do it without a prompt.'
            );
        }
        const client = createClient();
        if (!flags.yes) {
            const { name } = await client.json<{ name: string }>('getDraft', { id });
            await confirm(`Discard draft ${JSON.stringify(name)} and every change in it?`);
        }
        await client.run('deleteDraft', { id });
        note(`Deleted draft ${id}`);
    });

    const diagrams = program
        .command('diagrams')
        .description('List diagrams and save them as images');
    listCommand(diagrams, 'listDiagrams', 'List diagrams, last changed first', [
        column('ID'),
        column('NAME', 'name', true),
        column('UPDATED', 'updated_at'),
        column('URL'),
    ]);
    operationCommand(diagrams, 'image', 'getDiagramImage', 'Save the diagram as a PNG', {
        idName: 'diagram-id',
        options: [new Option('--file <path>', 'where to save the image; stdout when piped')],
    }).action(async (id: string, flags: Flags) => {
        const options = callOptions('getDiagramImage', flags, id);
        const file = flags.file as string | undefined;
        requireBinaryTarget(file);
        await writeBytes(await createClient().bytes('getDiagramImage', options), file);
    });

    const members = program.command('members').description('Look up who user ids belong to');
    listCommand(members, 'listMembers', 'List the people in the workspace', [
        column('ID'),
        column('NAME', 'name', true),
        column('EMAIL'),
    ]);

    const typesCommand = (
        name: string,
        operationId: OperationId,
        noun: string,
        own: Column<Row>
    ): Command =>
        operationCommand(
            program.command(name).description(`Look up ${noun} and their properties`),
            'list',
            operationId,
            `List the ${noun} of the workspace. --json shows how to write each property.`
        ).action(async (flags: Flags) => {
            const options = callOptions(operationId, flags);
            const types = await createClient().json<{ data: Row[] }>(operationId, options);
            if (flags.json) {
                printJson(types);
                return;
            }
            printTable(types.data, [
                column('TYPE'),
                column('LABEL'),
                own,
                {
                    flex: true,
                    header: 'PROPERTIES',
                    value: row =>
                        (row.properties as Array<{ key: string }>).map(({ key }) => key).join(', '),
                },
            ]);
        });
    typesCommand('entity-types', 'listEntityTypes', 'entity types', column('LAYER'));
    typesCommand(
        'relation-types',
        'listRelationTypes',
        'relation types',
        column('STORED', 'storage_direction')
    );

    return program;
}

function printResult(row: Row, flags: Flags): void {
    if (flags.json) {
        printJson(row);
    } else {
        printRecord(row);
    }
}

/** The body without the fields nobody gave. */
function definedOnly(body: JsonObject): JsonObject {
    return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

/** Prints what a batch did, and makes the command fail when an item did. */
function reportBatch(response: BatchResponse, flags: Flags, options: CallOptions): void {
    const { counts, results } = response;
    if (flags.json) {
        printJson(response);
    } else {
        if (results.length > 0) {
            printTable(results as unknown as Row[], BATCH_COLUMNS);
        }
        note(
            `${counts.created} created, ${counts.updated} updated, ${counts.existing} existing, ${counts.error} failed${where(options)}`
        );
    }
    if (counts.error > 0) {
        process.exitCode = 1;
    }
}

function refuseJsonWithFile(flags: Flags): void {
    if (flags.json && flags.file !== undefined) {
        throw new UsageError(
            "--json can't be combined with --file. Send stdout to a file instead."
        );
    }
}

function parseVersion(value: string | undefined): number | undefined {
    if (value === undefined) {
        return undefined;
    }
    if (!/^[1-9]\d*$/.test(value)) {
        throw new UsageError(`--expected-version must be a positive number, got "${value}".`);
    }
    return Number(value);
}

/** The links are replaced as a whole, so leaving them out has to be said. */
async function bpmnBody(flags: Flags): Promise<JsonObject> {
    if (flags.file !== undefined) {
        refuseWithFile(flags, {
            bindings: flags.bindings === false ? '--no-bindings' : '--bindings',
            xml: '--xml',
        });
        // `bpmn get --json` names the process; the API takes it from the path.
        const { entity_id: _entityId, ...body } = await readJsonObject(flags.file as string);
        return body;
    }
    if (flags.xml === undefined) {
        throw new UsageError('Give --xml with --bindings or --no-bindings, or --file.');
    }
    if (flags.bindings === undefined) {
        throw new UsageError(
            'Saving replaces every entity link. Add --bindings <path>, or --no-bindings to remove them.'
        );
    }
    if (flags.xml === '-' && flags.bindings === '-') {
        throw new UsageError('Only one of --xml and --bindings can be read from stdin.');
    }
    const bindings = flags.bindings === false ? [] : await readJson(flags.bindings as string);
    if (!Array.isArray(bindings)) {
        throw new CliError(`${String(flags.bindings)} must hold a JSON array.`);
    }
    return { entity_bindings: bindings, xml: await readText(flags.xml as string) };
}
