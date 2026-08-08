---
title: Comments tag
description: The `<comentario-comments>` tag is required to embed comments on a page
weight: 20
tags:
    - configuration
    - comments
    - embedding
    - HTML
    - i18n
    - language
    - Live update
seeAlso:
    - ../script-tag
    - /configuration/frontend/domain/authentication/sso
---

The `<comentario-comments>` tag is the second required element on a comment page (with the [script tag](../script-tag) being the first). It represents a [web component](https://developer.mozilla.org/en-US/docs/Web/API/Web_components) that provides the comment functionality.

<!--more-->

This tag marks the location for displayed comments.

After Comentario engine is initialised, the comments will appear inside the corresponding HTML element — as well as the profile bar, comment editor, and other relevant elements.

## Customising the comments

You can further customise Comentario by adding attributes to the `<comentario-comments>` tag. You can use the `Options` button next to the snippet to open the option editor.

Comentario recognises the following tag attributes:

<div class="table-responsive">

| Attribute                                              | Description                                                                    | Default value         |
|--------------------------------------------------------|--------------------------------------------------------------------------------|-----------------------|
| [`auto-init`](auto-init)                               | Whether to automatically initialise Comentario                                 | `true`                |
| [`auto-non-interactive-sso`](auto-non-interactive-sso) | Whether to automatically trigger non-interactive SSO authentication            | `false`               |
| [`css-override`](css-override)                         | Additional CSS stylesheet URL, or `false` to disable loading styles altogether |                       |
| [`domain-id`](domain-id)                               | Overrides the [domain](/kb/domain) to load the comments for                    |                       |
| [`heading-level`](heading-level)                       | Heading level used for the displayed comment count                             | `2`                   |
| [`lang`](lang)                                         | Language for the embedded Comentario                                           | Page language or `en` |
| [`live-update`](live-update)                           | Whether [Live update](/kb/live-update) of comments is enabled on the page      | `true`                |
| [`max-level`](max-level)                               | Maximum comment visual nesting level. Set to `1` to disable nesting altogether | `10`                  |
| [`no-fonts`](no-fonts)                                 | Set to `true` to avoid applying default Comentario fonts                       | `false`               |
| [`page-id`](page-id)                                   | Overrides the path (URL) of the current [page](/kb/domain-page)                |                       |
| [`theme`](theme)                                       | Colour theme to render Comentario in                                           | OS colour theme       |
{.table .table-striped}
</div>

### Changing attributes on-the-fly

The above attributes are *reactive*: changing one on an already-embedded tag (for example with `setAttribute()`) updates the widget without a page reload. This makes it possible to switch the comment thread, the language, or the appearance dynamically, which is particularly useful in single-page applications.

Attribute changes are applied after a short delay, so a series of rapid changes results in a single update. How "deep" that update is depends on the attribute changed:

<div class="table-responsive">

| Attribute                                              | Effect of a change                                                                    |
|--------------------------------------------------------|---------------------------------------------------------------------------------------|
| [`lang`](lang), [`css-override`](css-override)         | The whole widget is reinitialised                                                     |
| [`domain-id`](domain-id), [`page-id`](page-id)         | The page data and the comments are reloaded from the server                           |
| [`live-update`](live-update)                           | The comments are reloaded and the [Live update](/kb/live-update) subscription renewed |
| [`heading-level`](heading-level)                       | Only the displayed comment count heading is replaced                           |
| [`max-level`](max-level)                               | The already-loaded comments are re-rendered; nothing is fetched from the server       |
| [`no-fonts`](no-fonts), [`theme`](theme)               | Only the styling is affected; nothing is re-rendered                                  |
| [`auto-init`](auto-init)                               | Comentario is started up, but only if it hasn't been initialised yet                  |
| [`auto-non-interactive-sso`](auto-non-interactive-sso) | None: this attribute is only consulted while Comentario initialises                   |
{.table .table-striped}
</div>

{{< callout >}}
Reinitialising the widget or reloading the comments discards any comment that is currently being written or edited, so avoid changing such attributes while the user may be typing.
{{< /callout >}}

Below is an example of a customised `<comentario-comments>` tag:

```html
<comentario-comments auto-init="false"
                     auto-non-interactive-sso="true"
                     css-override="https://example.com/custom.css"
                     domain-id="f9136ff9-9a2c-46ac-96c1-e3753ae23984"
                     heading-level="3"
                     lang="ru"
                     live-update="false"
                     max-level="5"
                     no-fonts="true" 
                     page-id="/blog/post/123"
                     theme="dark"></comentario-comments>
```
