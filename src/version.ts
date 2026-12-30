import { readFileSync } from 'node:fs';

/** From package.json, which npm installs next to `dist`. */
export const { version } = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8')
) as { version: string };
