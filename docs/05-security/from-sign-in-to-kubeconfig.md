---
title: From sign-in to kubeconfig
description: What Krateo does when somebody signs in, how their groups become rights, and how to use kubectl as yourself.
sidebar_position: 7
type: explanation
---

Krateo has no permission system of its own. At sign-in, a person gets a Kubernetes identity, and from then on Kubernetes decides what they may do. So the same rules apply in the portal, with `kubectl` and in a script.

```mermaid
sequenceDiagram
  participant P as Browser
  participant A as authn
  participant K as Kubernetes
  participant S as snowplow
  P->>A: password, or the answer of your identity provider
  A->>K: request a certificate for this name and these groups
  K-->>A: certificate, valid for 24 hours
  A-->>P: token
  P->>S: open a page, with the token
  S->>K: read the resources with the person's certificate
  K-->>S: only what this person may see
```

## Two credentials, one identity

`authn` first checks who somebody is. How it does that depends on the kind of sign-in:

| Kind | Who checks the password | Where the groups come from |
|---|---|---|
| Local account | Krateo | The `User` resource |
| OpenID Connect | Your identity provider | The provider, at each sign-in |
| LDAP | Your directory | The directory, at each sign-in |

Then it issues two credentials that name the same person and the same groups:

- **A client certificate for Kubernetes.** The user name is the certificate's `CN`, and each group is an `O`. Kubernetes itself signs it. The certificate stays in the cluster, in the Secret `<user name>-clientconfig` in `krateo-system`, and the portal's data service uses it to read and change resources for this person.
- **A signed token for the browser.** With it, the portal shows Krateo's own services who is asking.

Both end together, after 24 hours by default. Then the person signs in again.

## From groups to rights

The rights come from ordinary Kubernetes role bindings for the person's groups. [Add people and groups](./add-people-and-groups.md) shows how to create them.

- **A change to a role or a binding takes effect at once,** also for people who are signed in. Kubernetes checks every request.
- **A change to somebody's groups takes effect at their next sign-in.** The groups are part of the certificate.

So if somebody must lose a right immediately, change the binding, not only the group.

## Use kubectl as yourself

With a local account, you can download your identity as a kubeconfig file. You then have the same rights in the terminal as in the portal.

Sign in at the address of `authn`. Replace `robin` with your user name. `curl` asks for your password:

```sh
AUTHN=https://authn.example.com
(umask 077; curl -fsS -u robin "$AUTHN/basic/login?d" -o krateo-kubeconfig)
```

In the cluster of the [quickstart](../01-get-started/quickstart.md), the address is `http://krateo.localhost:31001`.

The file names the cluster by its internal address, which works only inside the cluster. Replace it with the address of your cluster's API server. Your administrator can tell you this address:

```sh
kubectl config set-cluster krateo --kubeconfig krateo-kubeconfig --server=https://kubernetes.example.com:6443
```

Now check who you are:

```sh
export KUBECONFIG=$PWD/krateo-kubeconfig
kubectl auth whoami
```

```
ATTRIBUTE                                           VALUE
Username                                            robin
Groups                                              [devs krateo:principal:human system:authenticated]
```

`devs` is Robin's own group. Krateo adds `krateo:principal:human` for every person, and Kubernetes adds `system:authenticated` for everybody who is signed in.

And ask whether you may do something, here order the game from the quickstart:

```sh
kubectl auth can-i create goldenpaths.composition.krateo.io -n demo-system
```

After 24 hours, `kubectl` says that you must be logged in. Download the file again.

:::warning
The file contains your private key. Whoever has it can act as you until it ends. Don't put it in a repository or a chat.
:::

This download works only for local accounts. If your people sign in with an identity provider, connect your cluster to the same provider for `kubectl`. Most Kubernetes providers offer this.

## What administrators should know

- **Protect the Secrets in `krateo-system`.** They contain the certificates of the people who are signed in. Whoever can read them can act as these people. So give nobody except administrators the right to read Secrets there.
- **Change how long a sign-in lasts** with `AUTHN_KUBECONFIG_CRT_EXPIRES_IN`, in your values file. The shortest time that Kubernetes issues is 10 minutes:

```yaml
componentValues:
  authn:
    env:
      AUTHN_KUBECONFIG_CRT_EXPIRES_IN: 8h
```

- **Your cluster must sign client certificates.** Kubernetes has a built-in signer for this, `kubernetes.io/kube-apiserver-client`. A few managed clusters switch it off, and there nobody can sign in to Krateo.

## Next steps

- [Add people and groups](./add-people-and-groups.md)
- [Sign in with your identity provider](./sign-in-with-your-identity-provider.md)
