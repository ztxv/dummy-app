# TabSplit

Split bills with your roommates. TabSplit runs entirely on your own computer: no accounts to sign up for, no outside services, and it only listens on `localhost`.

## Run it on Windows 11

**You need:** [Node.js](https://nodejs.org) 22.13 or newer. The current LTS installer is the easy choice.

Open **Command Prompt** in this folder, then:

**1. Install** (also builds the finished app, and needs internet to download packages):

```
npm install
```

**2. Start:**

```
npm start
```

Then open <http://localhost:3000>. Press `Ctrl+C` to stop.

> **Using PowerShell?** If you see "running scripts is disabled on this system", type `npm.cmd` in place of `npm`, or use Command Prompt.

These commands also work on macOS and Linux.

## Test logins

Every account uses the password **`password123`**.

| Email | Who they are |
| --- | --- |
| `alex@example.com` | Lives at Maple Street. Start here. |
| `sam@example.com` | Lives at Maple Street |
| `priya@example.com` | Lives at Maple Street |
| `jordan@example.com` | Lives at Birch Avenue |
| `casey@example.com` | Lives at Birch Avenue |
| `riley@example.com` | No household yet. Join with code `MAPLE234`. |
| `admin@example.com` | Admin: sees all users and households |

All of this is made-up sample data, added the first time the app starts.

## Using it

- **Invite a roommate:** your household's code is at the bottom of the panel on the home screen. They create an account and enter it.
- **Who owes who:** debts are netted between each pair of people. Nobody is asked to pay someone they never shared a bill with.
- **Splits:** bills are split evenly. When a total does not divide exactly, some shares are one cent larger so that they add up.
- **Mark as paid:** either of the two people can do it. It records that the money changed hands; TabSplit does not move money. "Payments made" lets you undo one.
- **Fix a mistake:** whoever paid or added an expense can delete it.
- **Admin:** there is no screen for making someone an admin. Only the sample admin account is one.

## Other commands

| Command | What it does |
| --- | --- |
| `npm run reset` | Puts the sample data back. **Erases everything you added.** |
| `npm test` | Runs the automated tests |
| `npm run build` | Rebuilds after you change the code |

### Use a different port

```
set PORT=4000 && npm start
```

In PowerShell: `$env:PORT=4000; npm.cmd start`

## Good to know

- **On a phone:** the layout fits phone screens, but because the app only listens on `localhost`, a real phone on your Wi-Fi cannot open it. To preview the phone layout, press `F12` in Edge or Chrome, then `Ctrl+Shift+M`.
- **Your data** is in `data/tabsplit.db`. Back up that file to keep it.
- **Not built yet:** leaving or switching households, editing an expense, uneven splits, and password reset.
- **Before putting it online:** this is built for one computer. It would need HTTPS, limits on login attempts, and the sample accounts removed.

## Project layout

```
client/   React + TypeScript front end
server/   Express API, SQLite database, sample data
shared/   Money and balance rules used by both
tests/    Automated tests
```
