# Project rules

- `app/` is the system under test. Do not change it to make a test pass.
- Web tests: use page objects in `web-tests/pages` and fixtures in `web-tests/fixtures`. Locate elements by role or label, not CSS.
- Never use fixed waits such as `waitForTimeout`. Use Playwright's `expect` assertions, which retry.
- Every test creates its own user and room. Tests must not depend on order or on each other.
- Put rules and boundary values in API tests. Keep web tests for what the user sees.
- After a change, run both suites and report the real result.
