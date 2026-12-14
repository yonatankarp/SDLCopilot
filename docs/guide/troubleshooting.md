# Troubleshooting

## What it does

Fixes for common problems.

## When it happens

When something doesn't work.

## What you see and do

- **The page says "This browser has no key for the lab"** (a new browser, or one that lost its key): run `npm run link` in the lab's folder. It makes a new key and opens the lab with it; the server picks it up without a restart. Other browsers with the old key need the new link too.

  ![The page without a key](../images/no-key.png)
- **Missing sandbox prerequisites:** the server says what is missing and doesn't start. See [Getting started](getting-started.md). On Ubuntu 24.04 also run `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`.

## Settings

`DATA_DIR` decides where the token's hash lives.
