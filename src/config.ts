import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import { CliError, UsageError } from './errors.ts';

const DEFAULT_URL = 'https://app.caplo.ai';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export interface Credentials {
    apiKey: string;
    source: 'environment' | 'saved';
    url: string;
}

interface SavedLogin {
    apiKey: string;
    url: string;
}

/** `caplo-ai`, not `caplo`: another product with a `caplo` command may use that folder. */
export function configFile(): string {
    const base =
        process.env.XDG_CONFIG_HOME ||
        (process.platform === 'win32' && process.env.APPDATA) ||
        join(homedir(), '.config');
    return join(base, 'caplo-ai', 'config.json');
}

function readSavedLogin(): SavedLogin | null {
    const file = configFile();
    let text: string;
    try {
        text = readFileSync(file, 'utf8');
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return null;
        }
        throw error;
    }
    try {
        const { apiKey, url } = JSON.parse(text) as Partial<SavedLogin>;
        if (typeof apiKey === 'string' && typeof url === 'string') {
            return { apiKey, url };
        }
    } catch {
        // Falls through to the message below, which never quotes the file: it holds a key.
    }
    throw new CliError(`${file} is damaged. Run \`caplo login\` to write it again.`);
}

/** Saves the key where only this user can read it. */
export function saveLogin(login: SavedLogin): string {
    const file = configFile();
    mkdirSync(dirname(file), { mode: 0o700, recursive: true });
    // A new file, renamed into place, never has the wider permissions of an old one.
    const temporary = `${file}.${process.pid}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(login, null, 4)}\n`, { mode: 0o600 });
    renameSync(temporary, file);
    return file;
}

export function removeLogin(): boolean {
    try {
        rmSync(configFile());
        return true;
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return false;
        }
        throw error;
    }
}

/** The address of Caplo when `CAPLO_AI_URL` names another one, without any path. */
function urlFromEnvironment(): string | undefined {
    const value = process.env.CAPLO_AI_URL;
    if (!value) {
        return undefined;
    }
    if (!URL.canParse(value)) {
        throw new UsageError(`CAPLO_AI_URL is not a URL: ${value}`);
    }
    const url = new URL(value);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))) {
        throw new UsageError('CAPLO_AI_URL must start with https://, or point at localhost.');
    }
    return url.origin;
}

export function loginUrl(): string {
    return urlFromEnvironment() ?? DEFAULT_URL;
}

/** The key as it may be sent, or a message that does not repeat it. */
export function checkApiKey(value: string): string {
    const apiKey = value.trim();
    if (!/^caplo_sk_[\x21-\x7e]+$/.test(apiKey)) {
        throw new UsageError('That is not a Caplo API key. A key starts with caplo_sk_.');
    }
    return apiKey;
}

export function readCredentials(): Credentials {
    const urlOverride = urlFromEnvironment();
    if (process.env.CAPLO_AI_API_KEY) {
        return {
            apiKey: checkApiKey(process.env.CAPLO_AI_API_KEY),
            source: 'environment',
            url: urlOverride ?? DEFAULT_URL,
        };
    }
    const saved = readSavedLogin();
    if (saved && (urlOverride === undefined || urlOverride === saved.url)) {
        return { ...saved, source: 'saved' };
    }
    if (saved) {
        // A saved key goes only to the address it was saved for.
        throw new CliError(
            `The saved API key is for ${saved.url}, not ${urlOverride}. Run \`caplo login\`, or set CAPLO_AI_API_KEY.`
        );
    }
    throw new CliError(
        [
            'No API key. Run `caplo login`, or set CAPLO_AI_API_KEY.',
            ...(process.env.CAPLO_API_KEY
                ? [
                      'CAPLO_API_KEY is set, but this CLI does not read it: another product named Caplo uses that name too.',
                  ]
                : []),
        ].join('\n')
    );
}
