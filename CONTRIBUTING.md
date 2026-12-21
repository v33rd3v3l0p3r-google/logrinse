# Contributing to Logrinse

A small, fictional example of a missed match or an incorrect redaction is especially helpful. Never attach production logs, account details, or real credentials.

## Make your first rule change

Suppose a tool writes `passphrase=demo`, which the current assignment rule misses.

1. In `test/redact.test.js`, add this row to the cases array.

   ```js
   ['masks passphrases', 'passphrase=demo', 'passphrase=[SECRET_1]'],
   ```

2. Run `node --test` and confirm the new test fails for the expected reason.
3. In `redact.js`, find the assignment rule containing `password|passwd|pwd`. Add `passphrase` as another alternative. Add a second test that leaves `passphrase_hint=demo` unchanged.
4. Run `node --test` again, then `node build.js`. Open `logrinse.html`, paste both examples and check the highlights. Include the rebuilt file with the source change.

## How the code fits together

- `redact.js` collects start and end offsets in the original string. A rule with a capture group masks only the captured value. Use non-capturing groups for syntax.
- Overlapping spans merge before replacement. Identical values share an alias within each category for that scan. Counts represent replacement occurrences.
- `cli.js` implements file input, stdin, reporting and exit codes.
- `web/app.js` uses text nodes to display untrusted log content. Keep the page offline and avoid injecting HTML.
- `build.js` combines the engine, sample, and files in `web/`. Edit those sources instead of editing the generated HTML directly.

## Check a pull request

Describe the log format and the behavior before and after your change. Include both a positive and negative test. Check that long, non-matching lines remain fast. For interface changes, test paste, open, clear, rule toggles, custom text, Markdown with embedded backticks, and download on a narrow screen. Use synthetic data throughout.
