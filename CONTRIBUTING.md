# Contributing to Logrinse

A small, fictional example of a missed match or an incorrect redaction is especially helpful. Never attach production logs, account details, or real credentials.

## Try the tool or contribute a test

[Open the sample](https://v33rd3v3l0p3r-google.github.io/logrinse/). Try masking a repeated project name and copying the result as Markdown. A report that explains which step was confusing helps too.

- [Report a detection issue](https://github.com/v33rd3v3l0p3r-google/logrinse/issues/new?template=detection.md) with one invented input line, what happened and what you expected. Keep security reports [private](SECURITY.md).
- [Find a first issue](https://github.com/v33rd3v3l0p3r-google/logrinse/contribute). Comment with your approach if you want to coordinate. A test for an untested edge case or a correction to an example is welcome.
- Fork the repo, clone your fork, and create a branch. Node.js 20 or newer is enough. There are no dependencies to install.

```sh
git switch -c improve-logrinse
node --test
node cli.js --markdown examples/demo.log
```

## Make your first rule change

Here is how to reproduce the existing passphrase rule when adding a similar credential field.

1. Find this example in the cases array in `test/redact.test.js`. Add a new row for the field you want to support.

   ```js
   ['masks passphrases', 'passphrase=demo', 'passphrase=[SECRET_1]'],
   ```

2. Run `node --test` and confirm the new test fails for the expected reason.
3. In `redact.js`, find the assignment rule containing `password|passwd|pwd|passphrase`. Add your field as another alternative. Include a second test for a similar key that should stay visible, like `passphrase_hint=demo`.
4. Run `node --test` again, then `node build.js`. Open `logrinse.html`, paste both examples and check the highlights. Include both generated files, `logrinse.html` and `docs/index.html`, with the source change.

## How the code fits together

- `redact.js` collects start and end offsets in the original string. A rule with a capture group masks only the captured value. Use non-capturing groups for syntax.
- Overlapping spans merge before replacement. Identical values share an alias within each category for that scan. Counts represent replacement occurrences.
- `cli.js` implements file input, stdin, reporting and exit codes.
- `action.yml` describes the GitHub Action. `action.js` reads files on the runner and reports only the output path and counts or flags. Never log file contents or exception details. Run `node --test test/action.test.js` for the local runner tests. CI also runs the Action on the sample and checks all four outputs with `scripts/check-action.js`.
- `markdown.js` formats the redacted result for both the browser and CLI.
- `web/app.js` uses text nodes to display untrusted log content. Keep the page offline and avoid injecting HTML.
- `build.js` combines the engine, sample, and files in `web/`. Edit those sources instead of editing the generated HTML directly.

## Test the VS Code extension

Run `node scripts/build-vscode.js` to stage the extension under `dist/vscode`. The build copies the shared engine and fictional sample. Edit the sources in `vscode/` and rebuild before testing again.

For an interactive run, use `code --extensionDevelopmentPath="$PWD/dist/vscode"` from the repository root in Bash or PowerShell. Run **Logrinse: Try Sample Log**. For the editor integration tests, add `--extensionTestsPath="$PWD/vscode/host-suite.js"` and use an empty profile and extensions directory. The tests exercise previews, navigation and manual masks without using the system clipboard.

To make the installer, run `npx --yes @vscode/vsce@4.1.1 package --no-dependencies` from the staged directory. Check the printed file list before sharing the VSIX.

## Check a pull request

Describe the log format and the behavior before and after your change. Include both a positive and negative test. Check that long, non-matching lines remain fast. For interface changes, test paste, open, clear, rule toggles, custom text, Markdown with embedded backticks, and download on a narrow screen. Use synthetic data throughout.
