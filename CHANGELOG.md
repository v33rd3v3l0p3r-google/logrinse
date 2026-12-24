# Changes

## Unreleased

- Selecting text in the browser sample now preserves the first double-click selection.

## VS Code extension 0.1.0

- Review a selected excerpt or a full document in a separate preview. Jump between replacements, mask extra phrases and copy the result as text or fenced Markdown.

## GitHub Action 1.0.0

- Check build logs with `v33rd3v3l0p3r-google/logrinse@action-v1.0.0`. The [Action](ACTION.md) saves a redacted copy on the runner, shows category counts in the job summary and can fail the step on likely secrets or any match.

## 0.2.0

- Select a phrase in the original log to mask every exact occurrence. Manage those phrases under Custom text. Clear now removes custom phrases along with the original log.
- The IP rule covers IPv6, including scoped and IPv4-mapped addresses. The same rule controls both IP families.
- Mask passphrase assignments and string values in quoted Cookie and Set-Cookie fields. Older versions can leave these visible in logs. Check existing exports before sharing them.
- Run `logrinse --markdown` to produce a fenced block for a GitHub issue. The browser and CLI use the same formatter.
- Open Help improve Logrinse to report a missed match or find a first issue. Log text stays on the device.

## 0.1.1

- Linked the project support page from the npm package and browser app.

## 0.1.0

- First release of the offline browser app, Node.js CLI and shared redaction engine.
