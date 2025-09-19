---
title: Static configuration
description: Comentario command-line and environment configuration
weight: 10
tags:
    - configuration
    - secrets
    - CLI
    - command line
    - environment
    - IP
    - logging
    - debug
    - Live update
    - legal
    - terms of service
    - privacy policy
---

The static, or start-up, configuration of Comentario server can be set using command-line options or environment variables. Both methods are equivalent, with command-line options taking precedence.

<!--more-->

## Command-line help

Some command-line options have an equivalent setting in the form of an environment variable. You can get a complete list of supported options and variables by running:

```bash
./comentario -h
```

## Synopsis

```bash
comentario [OPTIONS]
```

## Options

Below is a list of available command-line options, with their environment equivalents (names starting with a `$`).

`-h`, `--help`
: Show help message (option summary) and exit.

`-c` VALUE, `--config`=VALUE, `$CONFIG_FILE`
: Path to a YAML file to load the configuration from. If provided, overrides other configuration parameters specified via the command line or environment variables.

`--config-write-to`=VALUE
: Save current config to given YAML file and exit.

`--secrets`=VALUE, `$SECRETS_FILE`
: Path to YAML file with [secrets](secrets).
: *Default value:* `secrets.yaml`

`--host`=VALUE, `$HOST`
: The IP to listen on. If you want to accept connections from any network interface, use value `0.0.0.0`.
: *Default value:* `localhost`

`--port`=VALUE, `$PORT`
: The port to listen on.
: *Default value:* `8080`

`--max-listen`=VALUE
: Maximum number of outstanding requests. `0` means no limit.
: *Default value:* `0`

`--cleanup-timeout`=VALUE
: Grace period for which to wait before killing idle connections.
: *Default value:* `10s`

`--graceful-timeout`=VALUE
: Grace period for which to wait before shutting down the server.
: *Default value:* `15s`

`--max-header-size`=VALUE
: Maximum number of bytes to read for request header (not request body).
: *Default value:* `1MiB`

`--keep-alive`=VALUE
: TCP keepalive timeout on accepted connections.
: *Default value:* `3m`

`--read-timeout`=VALUE
: Maximum duration before request read times out.
: *Default value:* `30s`

`--write-timeout`=VALUE
: Maximum duration before response write times out.
: *Default value:* `60s`

`--base-url`=VALUE, `$BASE_URL`
: Server's own [base URL](/kb/base-url).
: *Default value:* `http://localhost:8080`

`--base-docs-url`=VALUE, `$BASE_DOCS_URL`
: Base documentation URL. Comentario provides numerous links to various docpages in the Admin UI and the embedded part. The base URL of the documentation site points to Comentario production documentation by default.
: *Default value:* `https://docs.comentario.app`

`--tos-url`=VALUE, `$TOS_URL`
: URL of the Terms of Service page. Comentario provides users with links to the **Terms of Service** page in a number of places. Apart from being required by law in many countries, such a page is often mandatory when configuring [federated authentication](../idps) via an external service. By default, the [](/legal/tos) URL on the documentation website (see `--base-docs-url` above) is used.
: If you apply your own policies, you should reconfigure Comentario to using your own page URL. This page has to be hosted elsewhere as Comentario provides no means for storing it at the moment.
: *Default value:* `<base docs URL>/en/legal/tos/`

`--privacy-policy-url`=VALUE, `$PRIVACY_POLICY_URL`
: URL of the Privacy Policy page. Comentario provides users with links to the **Privacy** page in a number of places. Apart from being required by law in many countries, such a page is often mandatory when configuring [federated authentication](../idps) via an external service. By default, the [](/legal/privacy) URL on the documentation website (see `--base-docs-url` above) is used.
: If you apply your own policies, you should reconfigure Comentario to using your own page URL. This page has to be hosted elsewhere as Comentario provides no means for storing it at the moment.
: *Default value:* `<base docs URL>/en/legal/privacy/`

`--cdn-url`=VALUE, `$CDN_URL`
: Static file CDN URL.
: *Default value:* The [base URL](/kb/base-url)

`--static-path`=VALUE, `$STATIC_PATH`
: Path to static files.
: *Default value:* `.`

`--superuser`=VALUE, `$SUPERUSER`
: UUID or email of a user to become a [superuser](/kb/permissions/superuser).

`--home-content-url`=VALUE, `$HOME_CONTENT_URL`
: URL of a HTML page to display on Comentario homepage. If not specified, the home page wil redirect the user to the login page.

`--max-import-file-size`, `$MAX_IMPORT_FILE_SIZE`
: Maximum import file size. This can be either a number of bytes, or a number followed by a unit (`B`=bytes, `KB`=kilobytes, `MB`=megabytes etc.).
: *Default value:* `10MiB`

### Logging options

`-v`, `--verbose`
: Verbose logging (use `-vv` for debug logging). If specified, overrides `--log.level`.

`--log.level=[warning|info|debug]`, `$LOG_LEVEL`
: Log verbosity level. Will be overridden to `info` if `-v` is given, or to `debug` if `-vv` is given on the command line.
: *Default value:* `warning`

`--log.no-color`, `$LOG_NO_COLOR`
: Disable log colouring with ANSI control sequences.

`--log.full-ips`, `$LOG_FULL_IPS`
: Log IP addresses in full. If this options is omitted, only the first two bytes of IP addresses will be stored in corresponding fields, such as user's signup IP. This applies to both IPv4 (e.g. `172.168.x.x`) and IPv6 (e.g. `692e:eace:x:x:x:x:x:x`) addresses.

### Database options

`--db.max-idle-conns`=VALUE, `$DB_MAX_IDLE_CONNS`
: Maximum number of idle DB connections.
: *Default value:* `10`

`--db.debug`
: Enable database debug logging (meant for development purposes).

### Statistics options

`--stats.disable-page-views`, `$STATS_DISABLE_PAGE_VIEWS`
: Disable page view statistics gathering and reporting.

`--stats.max-days`, `$STATS_MAX_DAYS`
: Statistics retention and reporting period, in days.
: *Default value:* `30`

### Live update options

`--lu.disable`, `$NO_LIVE_UPDATE`
: Disable [live updates](/kb/live-update) via WebSockets.

`--lu.max-clients`=VALUE, `$WS_MAX_CLIENTS`
: Maximum number of WebSocket clients available for [](/kb/live-update).
: *Default value:* `10000`

### Development options

`--dev.disable-xsrf`
: Disable XSRF protection. This option is meant for development purposes only; each production environment should have XSRF protection activated.

`--dev.swagger-ui`
: Enable Swagger UI at `/api/docs`.

`--dev.e2e`
: Start server in the end-to-end testing mode. This option is meant for development purposes only.
