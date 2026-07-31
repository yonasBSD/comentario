---
title: Enable spoilers in comments
description: domain.defaults.markdown.spoilers.enabled
tags:
    - configuration
    - dynamic configuration
    - administration
seeAlso:
    - domain.defaults.markdown.images.enabled
    - domain.defaults.markdown.links.enabled
    - domain.defaults.markdown.tables.enabled
---

This [dynamic configuration](/configuration/backend/dynamic) parameter configures whether spoilers can be inserted in comments.

<!--more-->

* If set to `On`, commenters can insert [spoilers](/kb/markdown#spoilers) in comments, hiding text behind a **Hidden text** button the reader has to click in order to reveal it.
* If set to `Off`, commenters won't be able to insert spoilers, and the corresponding markup will be rendered as a regular blockquote, the `!` becoming a part of its text.

This setting only applies to newly written comments and does not affect spoilers in existing comments.
