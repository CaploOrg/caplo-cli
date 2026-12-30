import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { text } from 'node:stream/consumers';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

export const API_KEY = 'caplo_sk_testpref_not-a-real-key';

/** `CAPLO_CLI` points the same tests at another build, such as an installed package. */
const CLI = process.env.CAPLO_CLI
    ? resolve(process.env.CAPLO_CLI)
    : fileURLToPath(new URL('../src/cli.ts', import.meta.url));

export interface Result {
    code: number | null;
    stderr: string;
    stdout: string;
}

/** Runs the real command in its own process, away from the user's own settings. */
export async function caplo(
    args: string[],
    { env = {}, input = '' }: { env?: Record<string, string | undefined>; input?: string } = {}
): Promise<Result> {
    const child = spawn(process.execPath, [CLI, ...args], {
        env: {
            CAPLO_AI_API_KEY: API_KEY,
            PATH: process.env.PATH,
            // Windows has no network without it.
            SystemRoot: process.env.SystemRoot,
            XDG_CONFIG_HOME: join(tmpdir(), 'caplo-cli-test-no-login'),
            ...env,
        },
        stdio: 'pipe',
    });
    // A command that fails early may not read its input.
    child.stdin.on('error', () => undefined);
    child.stdin.end(input);
    const [stdout, stderr, code] = await Promise.all([
        text(child.stdout),
        text(child.stderr),
        new Promise<number | null>(resolve => child.once('close', resolve)),
    ]);
    return { code, stderr, stdout };
}

export function temporaryFolder(t: TestContext): string {
    const folder = mkdtempSync(join(tmpdir(), 'caplo-cli-'));
    t.after(() => rmSync(folder, { force: true, recursive: true }));
    return folder;
}

export function temporaryFile(t: TestContext, name: string, content: string | Uint8Array): string {
    const file = join(temporaryFolder(t), name);
    writeFileSync(file, content);
    return file;
}
