import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Compiled to dist/server/, so the project folder is two levels up.
const here = dirname(fileURLToPath(import.meta.url));

export const DATABASE_PATH = join(here, '..', '..', 'data', 'tabsplit.db');
export const CLIENT_DIR = join(here, '..', 'client');
