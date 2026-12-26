---
title: Sign in with your identity provider
description: Let people sign in to the portal with their company account, and use the groups they already have.
sidebar_position: 1.7
type: how-to
---

With an identity provider, people sign in to the portal with their company account, and you don't manage passwords in Krateo. This works with every provider that speaks OpenID Connect (OIDC). The examples use Keycloak.

What somebody may do still depends only on their groups. They now come from the provider at each sign-in.

## Before you start

You need:

- the address people open the portal with, here `https://portal.example.com`
- the right to register an application at your provider
- full rights on the cluster, and the values file of your installation

A user name belongs to one account. If somebody already has a local account in Krateo with the name they have at the provider, they can't sign in with the provider under that name. So give local accounts other names.

## 1. Register Krateo at the provider

Create an application (Keycloak calls it a client) with these settings:

| Setting | Value |
|---|---|
| Type | OpenID Connect, confidential: it has a secret |
| Flow | authorization code. In Keycloak: **Standard flow** |
| Redirect address | `https://portal.example.com/auth?kind=oidc` |

Krateo reads these claims:

| Claim | What it's used for |
|---|---|
| `preferred_username` | the user name in Krateo and in Kubernetes |
| `name`, `email` | shown in the portal |
| `groups` | a list of names, used exactly as they arrive |

`groups` must be in the ID token. Krateo asks the provider for the others if they're missing there. Many providers leave out `groups` until you set it up. In Keycloak, add a mapper of the type **Group Membership** to the client, with the claim name `groups`, **Add to ID token** on and **Full group path** off. Otherwise the group `devs` arrives as `/devs`.

## 2. Tell Krateo about the provider

Store the client's secret, without leaving it in the history of your shell:

```sh
read -rs CLIENT_SECRET
kubectl create secret generic company-sign-in -n krateo-system --from-literal=clientSecret="$CLIENT_SECRET"
```

Then describe the provider. Both resources belong in the namespace `krateo-system`:

```sh
kubectl apply -f - <<'EOF'
apiVersion: oidc.authn.krateo.io/v1alpha1
kind: OIDCConfig
metadata:
  name: company
  namespace: krateo-system
spec:
  discoveryURL: https://id.example.com/realms/company/.well-known/openid-configuration
  redirectURI: https://portal.example.com/auth?kind=oidc
  clientID: krateo
  clientSecret:
    name: company-sign-in
    namespace: krateo-system
    key: clientSecret
  allowedGroups: [admins, devs]
  onlyAllowedGroups: true
  graphics:
    displayName: Sign in with Example Corp
    icon: key
    backgroundColor: "#0b6e4f"
    textColor: "#ffffff"
EOF
```

- `discoveryURL` is the provider's own description of its addresses. Use an `https://` address that the cluster can reach.
- `allowedGroups` lets in only people who are in at least one of these groups. Without it, everybody with an account at the provider can sign in.
- `onlyAllowedGroups` passes on only the groups in that list, so a group somebody creates at the provider never gives rights in Krateo by accident.

It takes effect at once, without a restart. Krateo always asks for the scopes `openid`, `profile` and `email`. If the provider needs more to send the groups, add them as `additionalScopes`, separated by spaces.

## 3. Give the groups their rights

The groups of your provider get their rights as any other group does. Give rights to groups, not to single people. For `devs`, follow [Add people and groups](./add-people-and-groups.md) from step 2 on.

:::warning
The group `admins` has full rights on the platform. With it in `allowedGroups`, everybody in your provider's group `admins`, or in a subgroup of that name, is an administrator of Krateo. Check first who can add people to it. If your provider has no such group or uses it for something else, leave it out of the list, and keep using the account `admin`.
:::

## 4. Try it

Open the portal in a private window. Below the form there's a new button, **Sign in with Example Corp**. After signing in, open the menu with your name: your groups are in your profile.

Rights change at the next sign-in: if somebody joins or leaves a group at the provider, they keep their current rights until they sign in again or the session ends, after 24 hours by default.

Signing out of the portal doesn't sign people out at the provider.

## 5. Hide the password form

Once everybody signs in with the provider, take the form for a user name and password off the page:

```yaml
componentValues:
  authn:
    basic:
      listed: false
```

Apply it:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version $VERSION --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

This only hides the form. The accounts still exist and keep working. Keep `admin` with a strong password for the day the provider doesn't answer: set `listed` to `true`, apply it again, and the form is back.

## If it doesn't work

| What you see | Reason | What to do |
|---|---|---|
| The provider says the redirect address is wrong | the address registered there differs from `redirectURI` | compare them character by character, including `?kind=oidc` |
| **Access not granted**, for one person | none of their groups is in `allowedGroups` | add them to a group, or the group to the list |
| **Access not granted**, for everybody | the provider doesn't send `groups` in the ID token | check the mapper or the scopes |
| **Sign-in unavailable** | the user name belongs to another account, such as a local one, or it's reserved, as `admin` is | use another name at the provider |
| **This portal isn't open to your account yet** after signing in | the portal isn't open for the group | [open the portal for the group](./add-people-and-groups.md#2-open-the-portal-for-the-group) |
| Another error | the reason is in the log | `kubectl logs -n krateo-system deploy/authn --since=10m` |

## Next steps

- [Add people and groups](./add-people-and-groups.md)
- [Networking, ingress and certificates](../08-administration/networking-ingress-and-certificates.md) gives the portal its own address with HTTPS.
