# Logrinse for GitHub Actions

Check a build log before anyone attaches it to a bug report. Logrinse runs on the runner, keeps the original intact and writes a separate text file. The job summary shows how many values it replaced in each category. No log text goes to the console, summary or step outputs.

## Try it without a checkout

Copy [this workflow](https://github.com/v33rd3v3l0p3r-google/logrinse/blob/action-v1.0.0/.github/workflows/try-logrinse.yml) to `.github/workflows/try-logrinse.yml` on your default branch. Select **Actions → Try published Logrinse → Run workflow**. The workflow uses invented data and checks the published Action with no repository permissions. Expect four replacements across three categories.

Logrinse runs on the runner's Node.js 24 runtime. It needs no npm install or API key. For a fixed revision, replace `action-v1.0.0` in the examples with the full commit SHA from the [tag](https://github.com/v33rd3v3l0p3r-google/logrinse/tree/action-v1.0.0).

## Try the three-line demo from a local copy

1. Copy `action.yml`, `action.js`, `redact.js` and `LICENSE` into `.github/actions/logrinse/` in a test repository.
2. Copy `examples/logrinse.yml` to `.github/workflows/logrinse-demo.yml`. If you have the starter ZIP, extract its contents at the root of the test repository instead of copying files individually.
3. Commit the files on the default branch. Under **Actions**, choose **Try Logrinse** and **Run workflow**.

The sample contains the same fictional IP twice and one email. The last step verifies that the two IPs share the label `[IP_1]` and the email became `[EMAIL_1]`. The job summary should show three replacements. No artifact is uploaded.

## Check a build, including a failed build

Add these steps after checkout and project setup in a Linux job. Adjust the test command for your project.

```yaml
- name: Run tests
  id: tests
  run: npm test > build.log 2>&1
- name: Check test output
  if: ${{ !cancelled() && steps.tests.outcome != 'skipped' }}
  id: rinse
  uses: v33rd3v3l0p3r-google/logrinse@action-v1.0.0
  with:
    file: build.log
    fail-on: secret
```

Redirect both output streams directly to a file. Printing them or using `tee` can expose the original in GitHub's console before Logrinse starts. The check runs even if the tests fail, and the original test failure still fails the job.

To pass the redacted file to a later step in the same job, set `CLEAN_FILE` under its `env` to `${{ steps.rinse.outputs.path }}` and read that file as data. Avoid printing it or uploading it automatically. The file can still contain private data. Keep raw logs and term lists out of caches, artifacts and commits.

## Inputs

| Name | What to supply |
| --- | --- |
| `file` | Required workspace-relative path to one finished UTF-8 log, up to 5 MiB. |
| `terms-file` | Optional workspace-relative path to a UTF-8 file up to 64 KiB. Use up to 100 distinct, case-sensitive literal phrases, one per line. Blank lines are ignored. |
| `fail-on` | `never` (default) reports matches. `secret` fails on a SECRET match. `any` fails on any replacement, including custom terms. |

Use ordinary files. Paths with parent traversal, symlinks, drive prefixes or colons are rejected. The Action fails on unreadable files, NUL bytes, malformed UTF-8 or more than 50,000 candidate matches, even with `fail-on: never`. Split larger logs before running it.

## Step outputs

| Name | Example from the demo |
| --- | --- |
| `path` | Absolute path to a fresh `redacted.log` under the runner's temporary directory. Each invocation gets its own file. |
| `count` | `3` total replacements, including repeats. |
| `counts` | `{"IP":2,"EMAIL":1}` as JSON. Categories with zero matches are omitted. |
| `has-secrets` | `false` in the demo. A SECRET match sets this to `true`. |

The Action writes the outputs before enforcing the failure policy. When handling a failed step, check that `steps.rinse.outputs.path` exists before using it. A read or scan error produces no file.

## Limits

Use a trusted runner and workflow. Other steps in the job may be able to read both files. The Action does not delete the original, change past console output or redact logs from other jobs. On self-hosted runners, manage workspace cleanup separately.

Patterns can miss values and can flag harmless text. Review the complete file before sharing it. A zero count is not a privacy guarantee.
