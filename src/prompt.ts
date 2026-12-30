import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

import { CliError } from './errors.ts';

function ask(question: string, hidden: boolean): Promise<string | null> {
    return new Promise(resolve => {
        process.stderr.write(question);
        const output = hidden
            ? new Writable({ write: (_chunk, _encoding, done) => done() })
            : process.stderr;
        const reader = createInterface({ input: process.stdin, output, terminal: hidden });
        let answer: string | null = null;
        reader.once('line', line => {
            answer = line;
            reader.close();
        });
        // Ctrl+C and Ctrl+D close without an answer.
        reader.once('close', () => {
            if (hidden || answer === null) {
                process.stderr.write('\n');
            }
            resolve(answer);
        });
    });
}

/** Asks for a secret without showing what is typed. */
export async function askSecret(question: string): Promise<string> {
    const answer = await ask(question, true);
    if (answer === null) {
        throw new CliError('Cancelled.');
    }
    return answer;
}

export async function confirm(question: string): Promise<void> {
    const answer = await ask(`${question} [y/N] `, false);
    if (!/^y(es)?$/i.test(answer?.trim() ?? '')) {
        throw new CliError('Cancelled.');
    }
}
