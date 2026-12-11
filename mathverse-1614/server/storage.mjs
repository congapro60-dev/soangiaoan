import { DatabaseSync } from 'node:sqlite';
import { createSqlStorage } from './sql-storage.mjs';
export { createMemoryStorage } from './memory.mjs';

export const createSqliteStorage = (filename = ':memory:') => createSqlStorage(new DatabaseSync(filename));
