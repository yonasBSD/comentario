---
title: 'Attribute: theme'
description: The `theme` attribute of the `<comentario-comments>` tag specifies the colour scheme to use
tags:
    - configuration
    - comments
    - embedding
    - HTML
    - JavaScript
    - CSS
    - styling
seeAlso:
    - ../comments-tag
    - css-override
---

The `theme` attribute of the [comments tag](../comments-tag) can be used to change the default Comentario appearance for embedded comments.

<!--more-->

* Possible values for this attribute are `light` (the default) and `dark`.
* If this attribute is omitted, the default OS/browser colour theme is used: `dark` when dark mode is active, otherwise `light`.

The colour theme defines the colour palette used; comment appearance can be further fine-tuned by defining [custom CSS styles](css-override).

The `theme` setting will have no effect when `css-override` is set to `false`.

## Changing the value on-the-fly

This attribute is [reactive](../comments-tag#changing-attributes-on-the-fly): changing it on an already-embedded tag repaints the comments right away, without reloading the browser page:

```js
document.querySelector('comentario-comments').setAttribute('theme', 'dark');
```

Unlike the other attributes, `theme` is handled entirely by the Comentario stylesheet, which keys its colour palette off the attribute value. There's no JavaScript involved at all, so the switch is instantaneous and doesn't go through the usual short delay — and, of course, nothing is fetched or rerendered. Removing the attribute goes back to following the OS/browser colour theme.

This makes the attribute the right way to keep embedded comments in sync with a light/dark mode toggle on your website.
