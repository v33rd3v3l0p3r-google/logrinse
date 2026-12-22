# Logrinse

Clean a stack trace before you paste it into a public issue. Logrinse replaces common sensitive values with numbered labels so a maintainer can still follow a request across retries.

[Open Logrinse in your browser](https://v33rd3v3l0p3r-google.github.io/logrinse/) or [download the offline app](https://github.com/v33rd3v3l0p3r-google/logrinse/raw/refs/heads/main/logrinse.html). The sample uses fictional data. No server, account or package installation is needed to use the downloaded file.

![A sample checkout error with seven highlighted details and their replacements](https://raw.githubusercontent.com/v33rd3v3l0p3r-google/logrinse/main/docs/preview.png)

## Why keep the numbers?

```text
10:42:08  Listening on [IP_1]:8080
10:42:09  Authorization: Bearer [SECRET_1]
10:42:10  at charge (C:\Users\[USER_1]\shop\pay.js:42:8)
10:42:12  Connection refused by [IP_1]
```

The first and last lines refer to the same host. The file and line number still tell the maintainer where to look. Labels reset on every scan.

## Review a log

1. Click **Clear** and paste text, or drop a UTF-8 text file up to 1 MiB.
2. Review orange matches and green replacements. Turning off a rule can expose the original values.
3. Add hostnames, project IDs or names under **Custom text**, one exact, case-sensitive phrase per line.
4. Review the complete result, then download it or use **Copy as Markdown** for a fenced GitHub code block.

The page processes text locally. It has no analytics, external assets or application storage. The original stays visible in the left pane. Your clipboard, browser extensions, downloads and screenshots are outside the app's control.

## Use the command line

With Node.js 20 or newer, run Logrinse on a local file or pipe text into it.

```sh
npx logrinse --help
npx logrinse server.log > clean.log
echo "Contact demo@example.org" | npx logrinse
```

For regular use, install once with `npm install --global logrinse` and run `logrinse server.log`. To use the CLI from a source checkout, run any of these commands.

```sh
node cli.js examples/demo.log
node cli.js --json examples/demo.log
node cli.js --check examples/demo.log
node cli.js --keep IP --terms terms.txt server.log > clean.log
```

Omit the input path to read piped text. Use a different output file so shell redirection does not truncate the input. Keep terms files private.

| Option | Behavior |
| --- | --- |
| `--check` | Print only match counts to stderr. Exit 1 for findings, 0 for none. The demo intentionally returns 1. |
| `--json` | Print a JSON object with `text` and `counts`. |
| `--keep TYPE` | Skip EMAIL, USER, IP or SECRET. Repeat as needed. |
| `--terms FILE` | Also mask literal strings, one per line. |

Usage and file errors return 2. The CLI reads the entire input into memory. Split large logs before scanning. Both interfaces stop at more than 50,000 candidate matches.

## Coverage and limits

| Rule | Examples |
| --- | --- |
| Secrets | Common authorization headers, cookies, credential assignments, URL credentials, token prefixes, JWT-shaped strings and PEM private key blocks |
| Emails | Common ASCII email addresses |
| Usernames | Home directory names in Windows, macOS and Linux paths |
| IP addresses | Dotted IPv4 addresses, preserving port numbers |

**Always review the result.** Matching is heuristic. It can miss IPv6, encoded values, uncommon credential formats, personal data and copies of a secret outside a recognized context. It can also hide harmless version numbers or the rest of a query string. Output is for reading and may no longer parse as structured data. A clean check alone cannot establish that a log is safe to publish.

## Development

In a [source checkout](https://github.com/v33rd3v3l0p3r-google/logrinse), run `node --test` for the engine and CLI. Rebuild the standalone page with `node build.js`. See the [contribution guide](https://github.com/v33rd3v3l0p3r-google/logrinse/blob/main/CONTRIBUTING.md) for a walkthrough of a rule change and [security guidance](https://github.com/v33rd3v3l0p3r-google/logrinse/blob/main/SECURITY.md) for reporting issues.

## Support

[Buy me a chai and Maggi](https://v33rd3v3l0p3r-google.github.io/sparemap/support.html#logrinse) opens the shared support page for Logrinse and Sparemap. If Logrinse missed a detail or hid too much, [share feedback on GitHub](https://github.com/v33rd3v3l0p3r-google/logrinse/issues). Issues are public. Please use made-up examples and never post private logs.

[MIT license](https://github.com/v33rd3v3l0p3r-google/logrinse/blob/main/LICENSE)
