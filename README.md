# Logrinse

Clean a stack trace before you paste it into a public issue. Logrinse replaces common sensitive values with numbered labels so a maintainer can still follow a request across retries.

[Open Logrinse in your browser](https://v33rd3v3l0p3r-google.github.io/logrinse/) or [download the offline app](https://github.com/v33rd3v3l0p3r-google/logrinse/raw/refs/heads/main/logrinse.html). The sample uses fictional data. No server, account or package installation is needed to use the downloaded file.

**Try it in 20 seconds.** In the sample, select `shop` in the first Windows path and click **Mask selection**. Both paths change, while the file names and line numbers stay readable. Open **Custom text** to undo the mask.

[Report a missed or incorrect match](https://github.com/v33rd3v3l0p3r-google/logrinse/issues/new?template=detection.md) with made-up data, or [pick a first issue](https://github.com/v33rd3v3l0p3r-google/logrinse/contribute).

[Install for VS Code](https://github.com/v33rd3v3l0p3r-google/logrinse/releases/tag/vscode-v0.1.0) · [GitHub Action](https://github.com/v33rd3v3l0p3r-google/logrinse/blob/main/ACTION.md) · [Node.js package](https://www.npmjs.com/package/logrinse)

![A sample checkout error with seven highlighted details and their replacements](https://raw.githubusercontent.com/v33rd3v3l0p3r-google/logrinse/main/docs/preview.png)

<details>
<summary>What happens when the same address appears twice? Watch the 10-second demo.</summary>

![A sample log replaces an email and password and labels both appearances of the same IP address as IP_1.](https://raw.githubusercontent.com/v33rd3v3l0p3r-google/logrinse/main/docs/logrinse-demo.gif)

The retry and failure still point to the same server. You can follow the sequence without sharing the address.

</details>

## Why keep the numbers?

```text
10:42:08  Listening on [IP_1]:8080
10:42:09  Authorization: Bearer [SECRET_1]
10:42:10  at charge (C:\Users\[USER_1]\shop\pay.js:42:8)
10:42:12  Connection refused by [IP_1]
```

The first and last lines refer to the same host. The file and line number still tell the maintainer where to look. Labels reset on every scan.

## Review a log

1. Click **Clear** and paste text, or drop a UTF-8 text file up to 1 MiB. Clear also removes custom terms.
2. Review orange matches and green replacements. Turning off a rule can expose the original values.
3. Select a phrase on one line and click **Mask selection**. You can also add up to 100 phrases under **Custom text**, one exact, case-sensitive phrase per line.
4. Review the complete result, then download it or use **Copy as Markdown** for a fenced GitHub code block.

The page processes text locally. It has no analytics, external assets or application storage. The original stays visible in the left pane. Your clipboard, browser extensions, downloads and screenshots are outside the app's control.

## Redact a selection in VS Code

Download [Logrinse for desktop VS Code](https://github.com/v33rd3v3l0p3r-google/logrinse/releases/download/vscode-v0.1.0/logrinse-0.1.0.vsix) and choose **Extensions: Install from VSIX…** in the Command Palette. Run **Logrinse: Try Sample Log** to try the tool without opening your files.

Select an excerpt and right-click **Redact Selection**. Even if you select just `fictional` in `password=fictional-value`, the preview shows `[SECRET_1]` because Logrinse checks the full document for context. Review the read-only preview, then use **Copy Preview as Markdown** for a bug report. See the [editor guide](https://github.com/v33rd3v3l0p3r-google/logrinse/tree/main/vscode) for custom masks and limits.

## Use the command line

With Node.js 20 or newer, run Logrinse on a local file or pipe text into it.

```sh
echo "retry 192.0.2.1 failed 192.0.2.1" | npx logrinse@0.2.0
# retry [IP_1] failed [IP_1]
npx logrinse --help
npx logrinse server.log > clean.log
echo "Contact demo@example.org" | npx logrinse
```

For regular use, install once with `npm install --global logrinse` and run `logrinse server.log`. To use the CLI from a source checkout, run any of these commands.

```sh
node cli.js examples/demo.log
node cli.js --json examples/demo.log
node cli.js --markdown examples/demo.log
node cli.js --check examples/demo.log
node cli.js --keep IP --terms terms.txt server.log > clean.log
```

Omit the input path to read piped text. Use a different output file so shell redirection does not truncate the input. Keep terms files private.

| Option | Behavior |
| --- | --- |
| `--check` | Print only match counts to stderr. Exit 1 for findings, 0 for none. The demo intentionally returns 1. |
| `--json` | Print a JSON object with `text` and `counts`. |
| `--markdown` | Print a fenced code block for GitHub, even if your input contains backticks. Choose only one output mode. |
| `--keep TYPE` | Skip EMAIL, USER, IP or SECRET. Repeat as needed. |
| `--terms FILE` | Also mask literal strings, one per line. |

Usage and file errors return 2. The CLI reads the entire input into memory. Split large logs before scanning. Both interfaces stop at more than 50,000 candidate matches.

## Check a build log in GitHub Actions

The [Logrinse Action](ACTION.md) writes a separate redacted file on the runner and shows counts in the job summary. It can fail the step on a likely secret. It never uploads the file. Capture both stdout and stderr directly to a file because an Action cannot take back text already printed by an earlier step.

Add this step after creating `build.log` in the workspace.

```yaml
- uses: v33rd3v3l0p3r-google/logrinse@action-v1.0.0
  id: rinse
  with:
    file: build.log
    fail-on: secret
```

Use `${{ steps.rinse.outputs.path }}` to read the redacted file in a later step. Try the [sample workflow](.github/workflows/try-logrinse.yml) with invented data. The [setup guide](ACTION.md) covers failed builds, custom terms and all four outputs.

## Use from Node.js

```js
const { redact } = require('logrinse');
const { text, counts } = redact('peer=2001:db8::2 order=demo-42', { terms: ['demo-42'] });
// text is 'peer=[IP_1] order=[CUSTOM_1]'
// counts is { IP: 1, CUSTOM: 1 }
```

The result also has `spans`, an array with the type, alias and original string offsets for each replacement. Use `skip: ['IP']` to leave both IPv4 and IPv6 visible.

## Coverage and limits

| Rule | Examples |
| --- | --- |
| Secrets | Common authorization headers, cookie lines and quoted cookie strings, credential assignments, URL credentials, token prefixes, JWT-shaped strings and PEM private key blocks |
| Emails | Common ASCII email addresses |
| Usernames | Home directory names in Windows, macOS and Linux paths |
| IP addresses | IPv4 and IPv6, including compressed, scoped and IPv4-mapped IPv6 addresses. Brackets, ports and CIDR suffixes stay in place. |

**Always review the result.** Matching is heuristic. It can miss encoded values, arrays of cookies, uncommon credential formats, personal data and copies of a secret outside a recognized context. It can also hide harmless version numbers or the rest of a query string. Aliases match exact text, so two spellings of an IPv6 address can get different labels. Output is for reading and may no longer parse as structured data. A clean check alone cannot establish that a log is safe to publish.

## Development

In a [source checkout](https://github.com/v33rd3v3l0p3r-google/logrinse), run `node --test` for the engine, CLI and Action. Rebuild the standalone page with `node build.js`. See the [contribution guide](https://github.com/v33rd3v3l0p3r-google/logrinse/blob/main/CONTRIBUTING.md) for a walkthrough of a rule change and [security guidance](https://github.com/v33rd3v3l0p3r-google/logrinse/blob/main/SECURITY.md) for reporting issues.

## Support

[Buy me a chai and Maggi](https://v33rd3v3l0p3r-google.github.io/sparemap/support.html#logrinse) opens the shared support page for Logrinse and Sparemap. If Logrinse missed a detail or hid too much, [share feedback on GitHub](https://github.com/v33rd3v3l0p3r-google/logrinse/issues). Issues are public. Please use made-up examples and never post private logs.

[MIT license](https://github.com/v33rd3v3l0p3r-google/logrinse/blob/main/LICENSE)
