---
title: 'Attribute: max-level'
description: The `max-level` attribute of `<comentario-comments>` limits the number of nested reply lists
tags:
    - configuration
    - comments
    - embedding
    - HTML
    - JavaScript
seeAlso:
    - ../comments-tag
---

The `max-level` attribute of the [comments tag](../comments-tag) limits both the displayed indentation and the number of nested reply lists in embedded comments.

<!--more-->

Comments become [nested](/kb/comment-tree) when they are created as a reply to another comment. Comentario doesn't limit which comments can be replied to.

It is, however, difficult to deal with comments nested too deeply. Since every level gets indented further to the right, thus limiting the available width for the comment text, it will get unusable at some point.

To address the above issue, Comentario caps the number of nested reply lists at **10** by default. Deeper replies are kept as list items in the last permitted sublist, preserving their order without creating additional list levels. For example, `max-level="1"` keeps all replies in one sublist below each top-level comment, whereas `max-level="2"` permits two nested reply sublists.

## Changing the value on-the-fly

This attribute is [reactive](../comments-tag#changing-attributes-on-the-fly): changing it on an already-embedded tag rebuilds the comment lists right away, without reloading the browser page:

```js
document.querySelector('comentario-comments').setAttribute('max-level', '3');
```

Only the already-loaded [comment tree](/kb/comment-tree) is re-rendered, so nothing is fetched from the server and the user stays logged in. This makes the attribute a convenient way to adapt the nesting to the available width, for example on a viewport resize.

{{< callout >}}
Re-rendering the tree does close a reply or edit editor opened inside it, discarding its text, just like changing the comment sort order does. The editor for a new top-level comment isn't affected.
{{< /callout >}}
