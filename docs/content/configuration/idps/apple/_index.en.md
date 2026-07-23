---
title: Login via Apple
description: How to configure Sign in with Apple
weight: 100
tags:
    - configuration
    - identity provider
    - idp
    - authentication
    - OAuth2
    - Apple
seeAlso:
    - /configuration/backend/secrets
    - /configuration/frontend/domain/authentication
---

To let your users sign in with their **Apple account** (also known as *Sign in with Apple*), follow the below steps.

<!--more-->

{{< callout >}}
Sign in with Apple requires a paid [Apple Developer Program](https://developer.apple.com/programs/) membership. Also, Apple only allows `https://` callback URLs, so your Comentario instance must be served over HTTPS.
{{< /callout >}}

1. Log in to the [Apple Developer portal](https://developer.apple.com/account/) and navigate to **Certificates, Identifiers & Profiles**.
2. Under **Identifiers**, create an **App ID** (type *App*) for your website (for example, `com.example.myblog`), and enable the **Sign in with Apple** capability for it.
   {{< imgfig "register-app.png" "" "border shadow" >}}
3. Create another identifier of the type **Services ID** (for example, `com.example.myblog.comentario`). This value will be your *client ID* (the `key` in the secrets config below).
   {{< imgfig "register-services-id.png" "" "border shadow" >}}
4. Enable **Sign in with Apple** for the Services ID and click **Configure**:
    * Select the App ID created above as the **Primary App ID**.
    * Under **Website URLs**, register your Comentario domain and the return URL: `https://<your-comentario-domain>/api/oauth/apple/callback`
      {{< imgfig "web-auth-config.png" "" "border shadow" >}}
5. Under **Keys**, create a new key with **Sign in with Apple** enabled.
   {{< imgfig "register-key.png" "" "border shadow" >}}
6. Select the above App ID as its primary App ID. Download the private key file (`AuthKey_XXXXXXXXXX.p8`) — it can only be downloaded once — and note the **Key ID**.
   {{< imgfig "primary-app-id.png" "" "border shadow" >}}
7. Also note your **Team ID**, displayed in the top right corner of the Developer portal (also available under **Membership details**).
8. Update the [secrets configuration](/configuration/backend/secrets) with the above data. The `key` is the Services ID, and the `secret` is the *contents* of the downloaded `.p8` key file:
```yaml
...
idp:
  apple:
    key:    com.example.myblog.comentario
    teamId: 94BW9C26AR
    keyId:  W6X78PL0DM
    secret: |
      -----BEGIN PRIVATE KEY-----
      MIGTAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBHkwdwIBAQQg8FbGnk6xrqDLGYsF
      ...
      -----END PRIVATE KEY-----
...
```
9. Restart Comentario. You should now see Apple under **Configured federated identity providers** on the Static configuration page of the Administration UI.
10. Still in the Admin UI, navigate to the desired domain properties and tick off **Apple** on the [Authentication tab](/configuration/frontend/domain/authentication), then click **Save**.
   {{< imgfig "domain-auth.png" "" "border shadow" >}}

That's it! Your users should now be able to login using the **Apple** button in the Login dialog.

{{< callout "warning" >}}
Comentario generates the Apple client secret (a signed JWT) from the private key on server startup. Since Apple limits its validity to six months, make sure your Comentario instance gets restarted at least that often (which is normally the case when you keep it up to date).
{{< /callout >}}
