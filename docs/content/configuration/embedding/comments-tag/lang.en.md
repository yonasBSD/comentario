---
title: 'Attribute: lang'
description: The `lang` attribute of the `<comentario-comments>` tag controls language for the embedded comments
tags:
    - configuration
    - comments
    - embedding
    - HTML
    - JavaScript
    - i18n
    - language
seeAlso:
    - ../comments-tag
---

The `lang` attribute of the [comments tag](../comments-tag) specifies the language that should be used for the embedded Comentario comments.

<!--more-->

Its value is an [RFC 5646 tag](https://datatracker.ietf.org/doc/html/rfc5646). If the attribute is omitted, Comentario will try to look it up on the current page by querying its `<html>` element for the `lang` attribute.

For the language to actually be selected, it has to be one of the values listed under `Configuration` ⇒ `Static`. Otherwise, Comentario will fall back to the global default: `en` (English).

## Changing the value on-the-fly

This attribute is [reactive](../comments-tag#changing-attributes-on-the-fly): changing it on an already-embedded tag switches the language of the comments right away, without reloading the browser page:

```js
document.querySelector('comentario-comments').setAttribute('lang', 'fr');
```

Because every visible label has to be translated, Comentario reinitialises itself completely: the messages are refetched in the new language, and the page data and the comments are reloaded. Removing the attribute falls back to the `lang` attribute of the page's `<html>` element.

{{< callout >}}
Reinitialisation discards any comment that is currently being written or edited, so avoid changing the value while the user may be typing.
{{< /callout >}}
