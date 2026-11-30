# Security

Report vulnerabilities privately through GitHub's "Report a vulnerability" button on the Security tab of
this repository. Please do not open a public issue. Expect a first reply within a week.

Supported versions: the latest release only (0.x).

Scope: the content renderer (content is shown as text and URLs are limited to http(s) or root-relative
paths), the `journey-atlas` command line tool, and the published package. Dependencies are checked in CI
with `pnpm audit --prod` and updated through Dependabot.
