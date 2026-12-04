# Security policy

This app handles people's postal addresses, so privacy and security reports are taken seriously.

## What the app promises

- It runs entirely in the browser. There is no server, and nothing is collected or sent anywhere except the user's own requests to Google (sign-in and read-only People API).
- Data is stored only in the browser's `localStorage`. The Google access token stays in memory only.

Anything that breaks these promises is a security issue. Examples: data sent to a third party, script injection through imported files or contact data, the token being stored or leaked, or a dependency that phones home.

## Reporting a vulnerability

Please **do not open a public issue**. Report it privately through GitHub instead: on the repository's **Security** tab, choose **Report a vulnerability**.

Include the steps to reproduce, the affected version or commit, and the impact you expect. You can expect a first reply within a week.

## Supported versions

Only the latest version on `main` (the one deployed to GitHub Pages) is supported.
