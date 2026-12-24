# Logrinse for VS Code

Share a useful stack trace without copying the original log into a browser. Logrinse opens a read-only preview beside your editor, with matching values replaced by consistent labels. The source stays unchanged.

## Try it in 30 seconds

1. In desktop VS Code, open the Command Palette and choose **Extensions: Install from VSIX…**. Select the [Logrinse installer](https://github.com/v33rd3v3l0p3r-google/logrinse/releases/tag/vscode-v0.1.0).
2. Run **Logrinse: Try Sample Log**. The fictional checkout error has seven replacements. Select the count in the status bar to jump between them.
3. Select `shop` in a path. Right-click and choose **Mask All Occurrences in New Preview**. Both paths now use the same custom label. The earlier preview remains open.
4. Review every line. Use **Logrinse: Copy Preview as Text** or **Logrinse: Copy Preview as Markdown** to copy the entire active preview. The Markdown command adds a fenced code block for a GitHub issue.

## Use your own log

Select one block in a text editor, then right-click **Redact Selection**. For an entire file, run **Logrinse: Redact Entire Document**. The extension scans the full open document for context, even when only a selection is shown. For example, selecting just `fictional` inside `password=fictional-value` produces `[SECRET_1]`.

Matching covers common secret formats, emails, IP addresses and usernames in home paths. It can miss sensitive data or hide harmless text. Custom masks apply to exact, case-sensitive phrases within the current preview. Check each new preview before copying. Closing it discards the extension's copy when VS Code closes the document.

## Limits and privacy

- Desktop VS Code 1.90 or newer. One text document up to 1 MiB in UTF-8, including unselected lines. For larger input, use the [CLI](https://github.com/v33rd3v3l0p3r-google/logrinse#use-the-command-line).
- Logrinse makes no network requests, writes no logs to disk and sends no telemetry. It writes the clipboard only when you run a copy command. VS Code, other extensions and clipboard managers can have their own access or retention policies.
- Each preview is a snapshot. Run the command again if the source changes. The original may still be visible beside the preview, so check screenshots carefully.

[Report a missed match using invented data](https://github.com/v33rd3v3l0p3r-google/logrinse/issues/new?template=detection.md) · [Source and license](https://github.com/v33rd3v3l0p3r-google/logrinse)
