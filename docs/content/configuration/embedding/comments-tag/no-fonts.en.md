---
title: 'Attribute: no-fonts'
description: The `no-fonts` attribute of the `<comentario-comments>` disables default fonts
tags:
    - configuration
    - comments
    - embedding
    - HTML
    - JavaScript
seeAlso:
    - ../comments-tag
    - css-override
---

The `no-fonts` attribute of the [comments tag](../comments-tag) allows to disable applying standard Comentario root font ([Source Sans Pro](https://github.com/adobe-fonts/source-sans)) in embedded comments.

<!--more-->

If set to `true`, no font will be applied so all comments will be rendered in the same fonts as the containing page.

## Changing the value on-the-fly

This attribute is [reactive](../comments-tag#changing-attributes-on-the-fly): changing it on an already-embedded tag applies or removes the default font right away, without reloading the browser page:

```js
document.querySelector('comentario-comments').setAttribute('no-fonts', 'true');
```

This is a styling-only change: nothing is fetched from the server, no comment is re-rendered, and any comment being written or edited is left untouched.
