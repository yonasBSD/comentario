---
title: 'Attribute: domain-id'
description: The `domain-id` attribute of the `<comentario-comments>` tag allows to specify a domain to load comments for
tags:
    - configuration
    - comments
    - embedding
    - HTML
seeAlso:
    - ../comments-tag
    - /kb/domain
---

The `domain-id` attribute of the [comments tag](../comments-tag) can be used to explicitly provide ID of a domain to display embedded comments for.

<!--more-->

In order to display [comments](/kb/comment-tree), Comentario needs to figure out at least the following two things:

* [Domain](/kb/domain) hosting the comments.
* [Domain page](/kb/domain-page) the comments are on (see the [page-id attribute](page-id) for more details).

## Domain

By default, the embedded `comentario.js` script sends the [host](/kb/domain/#host) of the current page URL to the Comentario server, which uses it to look up the corresponding *domain object* and the related configuration.

In certain situations, however, this doesn't work. One example is opening a local HTML file, with a URL like `file:///home/user/path/to/page.html` — there's simply no host value at all.

In this case, you'll need to explicitly provide a *domain ID*, a unique identifier of your domain, which looks like `3777806a-b030-465e-a01c-84404e1c0126` and can be found on the Domain properties page.

When provided, it takes precedence over the URL host value mentioned above.
