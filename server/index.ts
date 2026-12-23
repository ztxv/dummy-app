import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createApp } from './app.js';
import { openDatabase } from './db.js';
import { CLIENT_DIR, DATABASE_PATH } from './paths.js';
import { seedIfEmpty } from './seed.js';

// Loopback only: nothing else on your network can connect.
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);

if (!existsSync(join(CLIENT_DIR, 'index.html'))) {
  console.error('The app has not been built yet. Run "npm install" first.');
  process.exit(1);
}

const db = openDatabase(DATABASE_PATH);
if (seedIfEmpty(db)) console.log('Added sample data. Test logins are in README.md.');

createApp(db, CLIENT_DIR).listen(PORT, HOST, (error?: NodeJS.ErrnoException) => {
  if (error) {
    console.error(
      error.code === 'EADDRINUSE'
        ? `Port ${PORT} is already in use. See "Use a different port" in README.md.`
        : error.message,
    );
    process.exit(1);
  }
  console.log(`TabSplit is running at http://localhost:${PORT} (press Ctrl+C to stop)`);
});
