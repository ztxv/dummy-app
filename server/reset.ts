import { dropAllTables, openDatabase } from './db.js';
import { DATABASE_PATH } from './paths.js';
import { seedIfEmpty } from './seed.js';

const db = openDatabase(DATABASE_PATH);
dropAllTables(db);
seedIfEmpty(db);
db.close();
console.log('Sample data restored. Everyone has been logged out.');
