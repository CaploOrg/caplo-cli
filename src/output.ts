import { writeFile } from 'node:fs/promises';

import { CliError, UsageError } from './errors.ts';

const MIN_FLEX_WIDTH = 12;
// Everything but tab and newline that a terminal may act on.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;

export interface Column<T> {
    header: string;
    /** Cut to fit the terminal. Piped output is never cut. */
    flex?: boolean;
    value: (row: T) => unknown;
}

export function print(text: string): void {
    process.stdout.write(text);
}

/** Messages for people go to stderr, so stdout holds only data. */
export function note(message: string): void {
    process.stderr.write(`${message}\n`);
}

export function printJson(value: unknown): void {
    print(`${JSON.stringify(value, null, 2)}\n`);
}

/** One line of plain text: names come from the workspace and may hold anything. */
function cell(value: unknown): string {
    if (value === null || value === undefined) {
        return '';
    }
    const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
    return text.replace(/[\t\n\r]+/g, ' ').replace(CONTROL, '');
}

function truncate(text: string, width: number): string {
    return text.length > width ? `${text.slice(0, width - 1)}…` : text;
}

/** Aligned with a header in a terminal; tab-separated without one when piped. */
export function printTable<T>(rows: T[], columns: Array<Column<T>>): void {
    const cells = rows.map(row => columns.map(column => cell(column.value(row))));
    if (!process.stdout.isTTY) {
        print(cells.map(line => `${line.join('\t')}\n`).join(''));
        return;
    }
    if (rows.length === 0) {
        note('Nothing found.');
        return;
    }
    const headers = columns.map(column => column.header);
    const widths = headers.map((header, index) =>
        cells.reduce((width, line) => Math.max(width, line[index]!.length), header.length)
    );
    const gaps = 2 * (columns.length - 1);
    let excess = widths.reduce((sum, width) => sum + width, gaps) - (process.stdout.columns || 80);
    // The widest flexible column gives way first.
    while (excess > 0) {
        const widest = columns.reduce(
            (best, column, index) =>
                column.flex &&
                widths[index]! > MIN_FLEX_WIDTH &&
                (best < 0 || widths[index]! > widths[best]!)
                    ? index
                    : best,
            -1
        );
        if (widest < 0) {
            break;
        }
        widths[widest]!--;
        excess--;
    }
    for (const line of [headers, ...cells]) {
        print(
            `${line
                .map((text, index) => truncate(text, widths[index]!).padEnd(widths[index]!))
                .join('  ')
                .trimEnd()}\n`
        );
    }
}

/** One object as `field  value` lines, with nested objects indented under their field. */
export function printRecord(record: object): void {
    const lines = recordLines(record, '');
    const width = lines.reduce((widest, [label]) => Math.max(widest, label.length), 0);
    print(
        lines.map(([label, value]) => `${label.padEnd(width)}  ${value}`.trimEnd()).join('\n') +
            '\n'
    );
}

function recordLines(record: object, indent: string): Array<[label: string, value: string]> {
    return Object.entries(record).flatMap(([key, value]): Array<[string, string]> => {
        if (value === null || value === undefined) {
            return [];
        }
        const label = `${indent}${cell(key)}`;
        if (typeof value === 'object' && !Array.isArray(value)) {
            const nested = recordLines(value as object, `${indent}  `);
            return nested.length > 0 ? [[label, ''], ...nested] : [];
        }
        return [
            [
                label,
                Array.isArray(value) && value.every(item => typeof item === 'string')
                    ? cell(value.join(', '))
                    : cell(value),
            ],
        ];
    });
}

/** Writes a document as it is, to a file or to stdout. */
export async function writeText(text: string, file: string | undefined): Promise<void> {
    if (file !== undefined && file !== '-') {
        await writeOutputFile(file, text);
    } else if (process.stdout.isTTY) {
        print(`${text.replace(/\r\n/g, '\n').replace(CONTROL, '').trimEnd()}\n`);
    } else {
        print(text);
    }
}

export async function writeBytes(bytes: Uint8Array, file: string | undefined): Promise<void> {
    if (file !== undefined && file !== '-') {
        await writeOutputFile(file, bytes);
        return;
    }
    process.stdout.write(bytes);
}

/** Before any request: an image in a terminal is noise. */
export function requireBinaryTarget(file: string | undefined): void {
    if (file === undefined && process.stdout.isTTY) {
        throw new UsageError('Add --file <path> to save the image, or pipe it somewhere.');
    }
}

async function writeOutputFile(file: string, content: string | Uint8Array): Promise<void> {
    try {
        await writeFile(file, content);
    } catch (error) {
        throw new CliError(`Could not write ${file}: ${(error as Error).message}`, {
            cause: error,
        });
    }
    note(`Saved ${file}`);
}
