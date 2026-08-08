---
title: heading-level
description: Configures the heading level used for the displayed comment count
weight: 35
tags:
    - configuration
    - comments
    - embedding
    - HTML
---

The `heading-level` attribute configures the HTML heading level used for the displayed comment count (for example, “3 comments”). This lets the heading fit the structure of the page that embeds Comentario.

The value must be an integer from `1` through `6`. If the attribute is missing or invalid, Comentario uses level `2`.

```html
<comentario-comments heading-level="3"></comentario-comments>
```

Changing this attribute after Comentario has started replaces only the comment count heading. It does not reload the comments. Comment author names are not headings, so deeply nested reply threads do not create invalid heading levels beyond `h6`.
