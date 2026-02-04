---
title: Allow moderators to set custom name
description: domain.defaults.comments.customName.moderator
tags:
    - configuration
    - dynamic configuration
    - administration
seeAlso:
    - domain.defaults.comments.deletion.author
    - domain.defaults.comments.deletion.moderator
    - domain.defaults.comments.editing.author
    - domain.defaults.comments.editing.moderator
---

This [dynamic configuration](/configuration/backend/dynamic) parameter can be used to specify whether moderators can use a customised name when posting comments on the domain.

<!--more-->

* When set to `On`, users with the moderator or owner [role](/kb/permissions/roles) and [superusers](/kb/permissions/superuser) will be able to set a custom name, which will be used when writing or editing a comment on the domain's pages. The name can be set in the User settings dialog (appearing on clicking the "cog" button).
* If set to `Off`, a moderator's comments will always bear the name defined in their profile.
