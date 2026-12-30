# Caplo CLI

[![npm](https://img.shields.io/npm/v/%40caplo-ai%2Fcli)](https://www.npmjs.com/package/@caplo-ai/cli)
[![CI](https://github.com/CaploOrg/caplo-cli/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/CaploOrg/caplo-cli/actions/workflows/ci.yml?query=branch%3Amain)

Work with your [Caplo](https://caplo.ai) workspace from a terminal, a script or a pipeline: entities,
relations, documents, BPMN, drafts and diagram images. It covers every operation of the
[public REST API](https://docs.caplo.ai/docs/integrations/public-rest-api).

Publishing a draft, drawing diagrams, reports and pages are not part of that API. Those happen in
Caplo, or through its [MCP server](https://docs.caplo.ai/docs/mcp-connections).

## Install

Needs Node.js 22.12 or later.

```bash
npm install --global @caplo-ai/cli
```

Or run it once without installing:

```bash
npx @caplo-ai/cli --help
```

## Log in

A workspace admin creates a key in Caplo under **Settings → API keys**. A key belongs to one workspace. Choose
**Read, and write to drafts only** when someone should review every change in Caplo.

```bash
caplo login
```

This checks the key and saves it in `~/.config/caplo-ai/config.json`, readable by you only. In a pipeline, set
`CAPLO_AI_API_KEY` instead; it wins over a saved key.

| Variable           | Meaning                                              |
| ------------------ | ---------------------------------------------------- |
| `CAPLO_AI_API_KEY` | API key to use                                       |
| `CAPLO_AI_URL`     | Address of Caplo. `https://app.caplo.ai` by default. |

`CAPLO_API_KEY` is not read. Another product named Caplo uses that variable, and its keys look the same.

Behind a proxy, set `NODE_USE_ENV_PROXY=1` next to `HTTPS_PROXY` (Node.js 22.21 or 24 and later).

## Commands

| Command                                    | What it does                                            |
| ------------------------------------------ | ------------------------------------------------------- |
| `login`, `logout`, `whoami`                | Save or remove the key; show its workspace and scopes   |
| `entities list, get`                       | Find entities by name, type, property or time of change |
| `entities create, update, delete`          | Change entities, one at a time or from a file           |
| `relations list, get`                      | Find relations by entity, type, property or time        |
| `relations create, update, delete`         | Change relations, one at a time or from a file          |
| `documents get, put, delete`               | The Markdown document of an entity                      |
| `bpmn get, put, delete`                    | The BPMN diagram of a process and its links to entities |
| `drafts list, get, create, delete`         | Open a draft to write into, or discard one              |
| `diagrams list, image`                     | Find diagrams and save them as PNG                      |
| `members list`                             | Who the user ids in other answers are                   |
| `entity-types list`, `relation-types list` | The types and properties of the workspace               |

Add `--help` to any of them for its options.

### Where changes go

Every change names its target: `--draft <id>` for a draft that someone reviews and publishes in Caplo, or
`--main` to change the repository directly. There is no default. `--main` needs a key with **Write** for
**Live repository**, which **Read and write** includes; other keys get exit code `4`.

```bash
draft=$(caplo drafts create --name "CMDB sync" --json | jq -r .id)
caplo entities create --draft "$draft" --type application --name CRM --property description="Customer system"
caplo relations create --draft "$draft" --type flows --from application:CRM --to application:ERP
caplo drafts get "$draft"
```

`--property key=text` sets a text. `--property-json key=json` sets any other value, and `null` removes the
property. `caplo entity-types list --json` shows how each property is written.

### Many at once

`--file` takes any number of entities or relations and sends them in calls of 100. `-` reads stdin.

```json
[
    { "type": "application", "name": "CRM", "properties": { "description": "Customer system" } },
    { "type": "application", "name": "ERP" }
]
```

```bash
caplo entities create --draft "$draft" --file entities.json --on-existing merge
```

An entity is identified by its type and name. One that exists is left as it is, or gets the properties
merged in with `--on-existing merge`, so running the same file again is safe.

### Reading everything, or only what changed

```bash
caplo entities list --type application --all --json > applications.json
caplo entities list --updated-after 2026-12-01T02:00:00Z --include-deleted --all --json
```

### Documents and BPMN

```bash
caplo documents get <entity-id> --file page.md
caplo documents put <entity-id> --draft "$draft" --file page.md

caplo bpmn get <process-id> --json > process.json
caplo bpmn put <process-id> --draft "$draft" --file process.json
```

The links between a BPMN diagram and entities are not in its XML, and saving replaces all of them. With
`--xml`, `bpmn put` therefore wants `--bindings <path>` or `--no-bindings`.

## In scripts

- Data goes to stdout, messages to stderr.
- Tables are tab-separated without a header when piped. `--json` prints what the API answered.
- With `--json`, errors are JSON on stderr.
- Past the rate limit of the API the command waits and goes on. After an outage it repeats reads, not writes.

| Exit code | Meaning                                                    |
| --------- | ---------------------------------------------------------- |
| `0`       | Done                                                       |
| `1`       | Failed, also when some items of a batch failed             |
| `2`       | Wrong usage                                                |
| `3`       | No API key, or one that is invalid, revoked or expired     |
| `4`       | The API key or its team lacks a permission for the command |

What a key may not see, such as someone's personal draft, is reported as not found, with `1`.

```yaml
- run: npx --yes @caplo-ai/cli@0.2 entities create --main --file entities.json --on-existing merge
  env:
      CAPLO_AI_API_KEY: ${{ secrets.CAPLO_AI_API_KEY }}
```

## From JavaScript or TypeScript

The client behind the commands can be imported, for a sync script that does more than a pipeline of commands. It
waits for the rate limit and follows pages in the same way. It is an ES module, with types.

```bash
npm install @caplo-ai/cli
```

```ts
import { CaploClient, createAll, readCredentials } from '@caplo-ai/cli';

// CAPLO_AI_API_KEY, or the key that `caplo login` saved.
const caplo = new CaploClient({ ...readCredentials(), notify: console.error });

const { data: applications } = await caplo.allPages('listEntities', {
    query: [['type', 'application']],
});
console.log(applications.map(({ id, name }) => `${id} ${name}`));

const draft = await caplo.json('createDraft', { body: { name: 'CMDB sync' } });
const { counts, failure } = await createAll(
    caplo,
    'entities',
    [{ type: 'application', name: 'CRM', properties: { description: 'Customer system' } }],
    'merge',
    { draft: draft.id }
);
if (failure) throw failure;
if (counts.error > 0) throw new Error(`${counts.error} entities failed`);
console.log(`Review it at ${draft.url}`);
```

| Call                        | For                                                               |
| --------------------------- | ----------------------------------------------------------------- |
| `json(operation, options)`  | One request that answers with data                                |
| `allPages(list, options)`   | Every row of a list                                               |
| `run(operation, options)`   | A delete, which answers nothing                                   |
| `bytes(operation, options)` | The PNG of a diagram                                              |
| `createAll(client, key, …)` | Any number of `'entities'` or `'relations'`, sent in calls of 100 |

- Operations have the names of the [API document](https://app.caplo.ai/api/v1/openapi.json), and their options
  and answers are typed from it. `Entity`, `Relation`, `RequestBodies['createEntities']` and
  `Responses['getMe']` are such types.
- A write takes `draft: id` or `main: true`. As with the commands, there is no default.
- When the API refuses a request, an `ApiError` is thrown with its `status` and `body.code`. `createAll` returns
  it as `failure`, next to the results of the calls before it.
- Only what `@caplo-ai/cli` itself exports is meant for use. Before 1.0, a minor version can change it.

## Development

Needs Node.js 22.18 or later, which runs TypeScript directly.

```bash
npm install
npm test
npm run dev -- entities list
```

- `spec/openapi.json` is a copy of the [live API document](https://app.caplo.ai/api/v1/openapi.json).
  `src/generated` is generated from it, and the tests hold every request to it.
- `npm run spec:check` fails when the live API has moved on; a workflow runs it every night. Fetch the
  new document with `npm run spec:update`. The type check and tests then point at what is missing.
- The commands are in `src/program.ts`, the flags for query parameters in `src/flags.ts`. What a script can
  import is in `src/index.ts`.

### Releasing

```bash
npm version <patch|minor|major>
git push --follow-tags
```

The release workflow tests the tag and publishes it to npm through
[trusted publishing](https://docs.npmjs.com/trusted-publishers), without a token. An owner of the npm package
sets that up once, right before a release: npm drops a new setup that has not published within 2 days.

```bash
npm trust github @caplo-ai/cli --file release.yml --repo CaploOrg/caplo-cli --env npm --allow-publish
```

## License

[Apache License 2.0](LICENSE)
