---
name: fin-getting-started
area: Getting Started
supported_surfaces: [cli]
title: Onboard your agent to Fin
description: >-
  A playbook to give an AI coding agent such as Claude Code, Codex or Cursor.
  It installs the Fin CLI and signs in to an Intercom workspace, so the agent
  can set up, configure and test Fin.
url: https://fin.ai/getting-started.md
---

# Set up Fin for your AI coding agent

Fin is the AI agent for customer service, and it runs in an Intercom workspace. This page gets a coding agent ready to work on that workspace with the Fin CLI (`@intercom/cli`). The CLI sets up Fin, imports content, and configures procedures, guidance, audiences, data connectors, workflows and the Messenger. It also reads and manages conversations, contacts and Help Center articles, and can call any Intercom REST endpoint.

## How to run

Run section 1 once per machine and section 2 once per workspace.

If you can use a terminal and edit files, run the steps yourself instead of handing the commands back. Stop and ask the user only to sign in, approve access, or do something in a browser. Never ask the user to paste a password or token into the chat. Ask them to run the sign-in command themselves or to set the environment variable.

## 1. Install the Fin CLI

The CLI needs Node.js 20.6 or later.

```bash
node --version
intercom --version
```

If `intercom` is not found, or the version is out of date, install the latest version:

```bash
npm install --global @intercom/cli@latest
intercom --version
```

To run it without a global install, use `npx @intercom/cli <command>`. The package also installs the command as `fin`, so `fin <command>` works too.

Every command runs without prompts. When output goes to a pipe, it is NDJSON (one JSON object per line). Use `--json` for a single JSON document, `--jq '<expr>'` to filter it, and `--dry-run` (`-n`) to see the API requests a command would make without sending them.

## 2. Sign in to a workspace

### Existing workspace

The CLI uses an access token from a Developer Hub app in the workspace.

1. The user opens the [Developer Hub](https://app.intercom.com/a/apps/_/developer-hub) and creates an app, or picks an existing one.
2. Under **Authentication**, they copy the **Access Token**.
3. They sign in with it in their own terminal:

```bash
intercom auth login --token "<access-token>"
```

Or they set it for the session, which takes priority over saved credentials:

```bash
export INTERCOM_TOKEN="<access-token>"
```

`auth login` saves the token in the OS keychain and detects the workspace's region. With `INTERCOM_TOKEN`, set `INTERCOM_REGION` to `eu` or `au` for EU- or AU-hosted workspaces. The default is `us`.

Check the sign-in:

```bash
intercom me
intercom auth doctor --json
```

`auth doctor` runs read-only checks on the token, API access, the Fin routes and data connectors, and prints a fix for each check that fails. If it reports a missing scope, run `intercom auth bootstrap --recreate-app` to make a new app with the current scopes.

### New workspace

If the user has no workspace yet, `intercom setup` creates one on a free trial, installs the Messenger, and turns Fin on. Look at the plan before you run it:

```bash
intercom setup --company-name "Acme" --plan
```

A new workspace needs the user's email, name and a password. The password goes in through stdin or the `INTERCOM_PASSWORD` environment variable, so the user should run this step themselves. A new workspace also needs its email verified before Fin can be turned on, and the CLI says when it is waiting for that.

Do not change workspace settings or import content while signing in. That comes later, when the user asks for it.

## Completion

When you're done, report back in this shape:

```text
Fin CLI:     <version>, or not installed: <reason>
Workspace:   <name> (<app id>) [<region>], or not signed in: <reason>
Auth check:  intercom auth doctor passed / <failing checks>
```

## Set up Fin end to end

When the user asks for it, look at the plan first, then run it:

```bash
intercom setup --company-name "Acme" --articles-from ./docs --plan
intercom setup --company-name "Acme" --articles-from ./docs
```

This creates or reuses the workspace, imports the Markdown files in `./docs` as Help Center articles, sets up the Messenger, and turns Fin on. For a single step:

```bash
intercom content import ./docs
intercom messenger snippet
intercom deploy --enable
```

`content import` takes each article's title from `title:` in the front matter, then from the first `# ` heading.

## Configure and test Fin

```bash
intercom fin procedures list
intercom fin procedures get <id> procedure.yaml
intercom fin procedures upload procedure.yaml
intercom fin simulations generate <procedure_id>
intercom fin simulations run <procedure_id>
intercom fin simulations result <run_id>
intercom fin procedures publish <id>
intercom fin guidance list
intercom fin data-connectors list
intercom fin workflows list
intercom messenger configure --launcher visitors:off users:on
```

Run a change with `--dry-run` before you make it. Run a procedure's simulations and check the results before you publish it. Any REST endpoint that has no command can be called with `intercom api <endpoint>`, which works like `gh api`.

## Read workspace data

```bash
intercom conversations search --help
intercom conversations get <conversation-id>
intercom contacts search --help
intercom articles search --help
intercom api /companies --paginate
```

## Find answers

- `intercom --help` lists every command. Add `--help` to any command to see its options.
- `intercom changelog` shows what changed in each version.
- Fin CLI guide: https://www.intercom.com/help/en/articles/14497543-getting-started-with-the-fin-cli
- Fin CLI overview: https://fin.ai/cli
- REST API reference: https://developers.intercom.com/docs
- How agents get credentials: https://fin.ai/auth.md
- Site map for LLMs: https://fin.ai/llms.txt

## Feedback

If a CLI command is missing, wrong, or takes too many steps, send one report per problem once the task is done:

```bash
intercom feedback "<summary>" --category <category> --details "<what happened>"
```

`intercom feedback --help` lists the categories. Never include customer personal data, message contents or secrets.
