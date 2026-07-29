---
title: 'Attribute: live-update'
description: The `live-update` attribute of the `<comentario-comments>` tag disables live comment updates
tags:
    - configuration
    - comments
    - embedding
    - HTML
    - JavaScript
    - Live update
seeAlso:
    - ../comments-tag
---

The `live-update` attribute of the [comments tag](../comments-tag) controls whether [live updates](/kb/live-update) of comments on the page is enabled.

<!--more-->

* If set to `false`, the Live update is disabled for this particular page.
* If set to `true` or omitted, the Live update is enabled.

{{< callout >}}
This attribute has no effect when live update is disabled [globally on the server](/configuration/backend/static) by passing the `--no-live-update` option.
{{< /callout >}}

## Changing the value on-the-fly

This attribute is [reactive](../comments-tag#changing-attributes-on-the-fly): changing it on an already-embedded tag subscribes to, or unsubscribes from, live updates without reloading the browser page:

```js
document.querySelector('comentario-comments').setAttribute('live-update', 'false');
```

Setting it to `false` closes the websocket connection to the server; setting it back to `true`, or removing the attribute, opens a new one.

{{< callout >}}
Toggling the attribute also reloads the page data and the comments, in order to pick up whatever has been missed while the subscription was inactive. This discards any comment that is currently being written or edited, so avoid changing the value while the user may be typing.
{{< /callout >}}
