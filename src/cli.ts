#!/usr/bin/env node
import { CommanderError } from 'commander';

import { describeError, exitCodeOf } from './errors.ts';
import { note } from './output.ts';
import { buildProgram } from './program.ts';

// `caplo entities list | head` closes the pipe early, which is not a failure.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EPIPE') {
        process.exit();
    }
    throw error;
});

try {
    await buildProgram().parseAsync();
} catch (error) {
    if (error instanceof CommanderError) {
        // Commander has printed its message or the help already.
        process.exitCode = error.exitCode === 0 ? 0 : 2;
    } else {
        note(describeError(error, process.argv.includes('--json')));
        process.exitCode = exitCodeOf(error);
    }
}
