# Room Booking: Test Automation Framework

Automated web and API tests for a small room-booking app, run by GitHub Actions on every pull request.

| Folder | What it holds |
|---|---|
| `app/` | The app under test: a small Node.js server and web page, no dependencies |
| `web-tests/` | Playwright + TypeScript, with page objects and fixtures |
| `api-tests/` | C# / .NET 10 + NUnit, using HttpClient |

## Run it

You need Node.js 22 and the .NET 10 SDK.

```bash
# Web tests (starts the app for you)
cd web-tests
npm ci
npx playwright install chromium
npm test

# API tests: start the app in one terminal, from the project root...
# macOS / Linux
ENABLE_TEST_API=1 node app/server.js
# Windows PowerShell
$env:ENABLE_TEST_API=1; node app/server.js

# ...then run the tests in another
dotnet test api-tests
```

## Design choices

- **Rules are tested at the API level.** Opening hours, capacity and overlapping times are checked there on both sides of each limit, because API tests are faster and more stable. Web tests cover the main user flows and error messages.
- **Every test makes its own user and room.** Tests can run in parallel and in any order. The room comes from a test-only endpoint that is off unless `ENABLE_TEST_API=1`.
- **No fixed waits.** Web tests use role and label locators with retrying assertions.

## Not covered

Mobile, performance, and browsers other than Chromium.
