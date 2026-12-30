import { readFile } from 'node:fs/promises';
import { buffer } from 'node:stream/consumers';

import { CliError, UsageError } from './errors.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type JsonObject = Record<string, unknown>;

export type Endpoint = string | { name: string; type: string };

/** Ids go into the path of a request, so nothing but a UUID gets through. */
export function parseId(value: string): string {
    if (!UUID.test(value)) {
        throw new UsageError(`Not an id: "${value}". Ids look like 0b6f2c1e-....`);
    }
    return value.toLowerCase();
}

/** The text of a file, or of stdin for `-`. */
export async function readText(file: string): Promise<string> {
    let bytes: Buffer;
    try {
        bytes = file === '-' ? await buffer(process.stdin) : await readFile(file);
    } catch (error) {
        throw new CliError(`Could not read ${file}: ${(error as Error).message}`, { cause: error });
    }
    try {
        // Refuses other encodings instead of storing replacement characters. Drops a BOM.
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (error) {
        throw new CliError(`${sourceName(file)} is not UTF-8 text.`, { cause: error });
    }
}

export async function readJson(file: string): Promise<unknown> {
    const text = await readText(file);
    try {
        return JSON.parse(text) as unknown;
    } catch (error) {
        throw new CliError(`${sourceName(file)} is not valid JSON: ${(error as Error).message}`, {
            cause: error,
        });
    }
}

export async function readJsonObject(file: string): Promise<JsonObject> {
    const value = await readJson(file);
    if (!isObject(value)) {
        throw new CliError(`${sourceName(file)} must hold a JSON object.`);
    }
    return value;
}

/** The items of a batch file: a JSON array, or an object as the API takes it. */
export async function readBatch(
    file: string,
    key: 'entities' | 'relations'
): Promise<{ items: unknown[]; onExisting?: string }> {
    const value = await readJson(file);
    if (Array.isArray(value)) {
        return { items: value };
    }
    if (isObject(value) && Array.isArray(value[key])) {
        const { [key]: items, on_existing: onExisting, ...others } = value;
        const unknown = Object.keys(others);
        if (unknown.length === 0 && (onExisting === undefined || typeof onExisting === 'string')) {
            return { items: items as unknown[], ...(onExisting ? { onExisting } : {}) };
        }
        if (unknown.length > 0) {
            throw new CliError(`${sourceName(file)} has unknown fields: ${unknown.join(', ')}`);
        }
    }
    throw new CliError(
        `${sourceName(file)} must hold a JSON array, or an object with "${key}" as an array.`
    );
}

function sourceName(file: string): string {
    return file === '-' ? 'stdin' : file;
}

function isObject(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function splitPair(value: string): [key: string, value: string] {
    const at = value.indexOf('=');
    if (at < 1) {
        throw new UsageError(`Expected key=value, got "${value}".`);
    }
    return [value.slice(0, at), value.slice(at + 1)];
}

/** Properties from `--property key=text` and `--property-json key=json`. */
export function parseProperties(texts: string[], jsons: string[]): JsonObject | undefined {
    const properties = new Map<string, unknown>();
    const add = (key: string, value: unknown) => {
        if (properties.has(key)) {
            throw new UsageError(`Property "${key}" is given twice.`);
        }
        properties.set(key, value);
    };
    for (const pair of texts) {
        add(...splitPair(pair));
    }
    for (const pair of jsons) {
        const [key, json] = splitPair(pair);
        let value: unknown;
        try {
            value = JSON.parse(json);
        } catch {
            throw new UsageError(
                `Property "${key}" is not valid JSON: ${json}. For text, use --property.`
            );
        }
        add(key, value);
    }
    return properties.size > 0 ? Object.fromEntries(properties) : undefined;
}

/** One end of a relation: an entity id, or `type:name`. */
export function parseEndpoint(value: string): Endpoint {
    if (UUID.test(value)) {
        return value.toLowerCase();
    }
    const at = value.indexOf(':');
    if (at < 1 || at === value.length - 1) {
        throw new UsageError(
            `Expected an entity id or type:name, such as application:CRM, got "${value}".`
        );
    }
    return { name: value.slice(at + 1), type: value.slice(0, at) };
}
