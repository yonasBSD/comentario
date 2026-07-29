---
title: 'Attribute: domain-id'
description: The `domain-id` attribute of the `<comentario-comments>` tag allows to specify a domain to load comments for
tags:
    - configuration
    - comments
    - embedding
    - HTML
    - JavaScript
seeAlso:
    - /configuration/backend/dynamic/domain.defaults.embed.origins.allowed
    - ../comments-tag
    - page-id
    - /kb/domain
---

The `domain-id` attribute of the [comments tag](../comments-tag) can be used to explicitly provide ID of a domain to display embedded comments for.

<!--more-->

In order to display [comments](/kb/comment-tree), Comentario needs to figure out at least the following two things:

* **Domain** hosting the comments.
* **Domain page** the comments are on.

## Domain

By default, the embedded `comentario.js` script sends the **host** component of the current page URL to the Comentario server, which uses it to look up the corresponding [domain object](/kb/domain) and the related configuration.

In certain situations, however, this doesn't work. One example is opening a local HTML file, with a URL like `file:///home/user/path/to/page.html` — there's simply no host value at all. In this case, you'll need to explicitly provide a *domain ID*, a unique identifier of your domain, which looks like `3777806a-b030-465e-a01c-84404e1c0126` and can be found on the Domain properties page.

When provided, it takes precedence over the URL host value mentioned above.

{{< callout >}}
When overriding the domain, you'll also need to allow loading comments from the current [origin](https://developer.mozilla.org/en-US/docs/Glossary/Origin) using the [](/configuration/backend/dynamic/domain.defaults.embed.origins.allowed) dynamic configuration parameter.

For example, for the `file:` URL above you'll have to add `null` as an allowed origin.
{{< /callout >}}

## Domain page

The [domain page](/kb/domain-page) to serve comments for is by default determined by the **path** component of the current URL. Needless to say, the page must belong to the domain described above.

The page path can also be overridden: see the [page-id attribute](page-id) for more details.

## Changing the value on-the-fly

This attribute is [reactive](../comments-tag#changing-attributes-on-the-fly): changing it on an already-embedded tag reloads the page data and the comments for the new domain, without recreating the element or reloading the browser page:

```js
document.querySelector('comentario-comments').setAttribute('domain-id', '3777806a-b030-465e-a01c-84404e1c0126');
```

Removing the attribute switches back to looking the domain up by the host component of the current URL.

{{< callout >}}
Reloading the comments discards any comment that is currently being written or edited, so avoid changing the value while the user may be typing.

Keep in mind that the [allowed origins](/configuration/backend/dynamic/domain.defaults.embed.origins.allowed) requirement applies to the newly selected domain as well.
{{< /callout >}}
