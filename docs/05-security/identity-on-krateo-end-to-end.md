---
title: Run Krateo's own Keycloak
description: Install Keycloak as part of Krateo, add the first person, and sign in to the portal with it.
sidebar_position: 1.8
type: how-to
---

If you have no identity provider yet, Krateo can bring one: Keycloak, an open source identity provider. Krateo installs it with its database, creates the sign-in for the portal, and keeps both in step with your values file.

If your organization already has an identity provider, you don't need this. See [Sign in with your identity provider](./sign-in-with-your-identity-provider.md).

## What you get

| Part | What it does |
|---|---|
| Keycloak and a PostgreSQL database | Store the accounts, passwords and groups |
| A realm named `krateo` | The accounts of your platform, with the groups `admins`, `devs`, `sre` and `tenants` |
| A client named `krateo-portal` | Lets the portal use this sign-in |
| A button on the sign-in page | **Sign in with Keycloak** |

## Before you start

You need:

- **A portal with its own address and HTTPS,** as described in [Networking, ingress and certificates](../08-administration/networking-ingress-and-certificates.md). This guide uses `https://portal.example.com`.
- **A certificate that is publicly trusted.** Krateo checks Keycloak's certificate when somebody signs in.
- **A default StorageClass,** for the database.
- The values file of your installation, and full rights on the cluster.

## 1. Set the values

Add this to `krateo-values.yaml`:

```yaml
exposure:
  hosts:
    keycloak: keycloak.example.com
features:
  keycloak: true
valuesOwnedFeatures:
  - keycloak
componentValues:
  keycloak:
    keycloak:
      hostname: https://keycloak.example.com
  krateo-keycloak-realm:
    parentClient:
      baseUrl: https://portal.example.com
      redirectUris:
        - https://portal.example.com/auth?kind=oidc
    oidcConfig:
      keycloakUrl: https://keycloak.example.com
```

Keep what's already in the file, also under `exposure`. The same name must stand in three places: under `hosts`, as `hostname` and as `keycloakUrl`.

Replace the addresses with yours. Apply the values:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version $VERSION --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

## 2. Create the DNS record

Krateo adds `keycloak.example.com` to the Gateway and to the certificate. Point this name to the same address as the portal. Then wait until Keycloak answers. This takes several minutes:

```sh
until curl -fsS https://keycloak.example.com/realms/krateo/.well-known/openid-configuration >/dev/null 2>&1; do sleep 10; done
until kubectl get oidcconfig keycloak -n krateo-system 2>/dev/null; do sleep 5; done
```

## 3. Create the first person

Create an account in Keycloak, with a group and a temporary password. This runs Keycloak's own command-line tool inside its pod, with the administrator's account that the installation created:

```sh
KC_USER=$(kubectl get secret keycloak-bootstrap-admin -n krateo-system -o jsonpath='{.data.username}' | base64 -d)
KC_PASSWORD=$(kubectl get secret keycloak-bootstrap-admin -n krateo-system -o jsonpath='{.data.password}' | base64 -d)
FIRST=$(openssl rand -base64 18)
kubectl exec -i keycloak-0 -n krateo-system -- bash -s <<EOF
kc() { /opt/keycloak/bin/kcadm.sh "\$@" --config /tmp/kcadm; }
kc config credentials --server http://localhost:8080 --realm master --user '$KC_USER' --password '$KC_PASSWORD'
kc create users -r krateo -s username=ada -s enabled=true -s firstName=Ada -s lastName=Example \
  -s email=ada@example.com -s emailVerified=true -s 'groups=["/devs"]'
kc set-password -r krateo --username ada --new-password '$FIRST' --temporary
rm /tmp/kcadm
EOF
echo "$FIRST"
```

Hand over this password. Keycloak asks for a new one at the first sign-in.

## 4. Sign in

Open the portal and choose **Sign in with Keycloak**. Sign in as `ada` with the temporary password, and choose a new one. You come back to the portal.

What Ada sees depends on the group `devs`. To open the portal for it, and to let it order services, follow [Add people and groups](./add-people-and-groups.md) from step 2 on.

## Add more people

Repeat step 3 for each person. These accounts live only in Keycloak's database, not in your values file. The groups `admins`, `devs`, `sre` and `tenants` exist already. By default, people in `tenants` alone can't sign in to the portal.

:::warning
The group `admins` has full rights on the platform. Give it to as few people as possible.
:::

## Keycloak's own administration pages

Keep them reachable only from your own network: block the path `/admin` for everyone else in front of your Gateway.

The address is `https://keycloak.example.com/admin`. Sign in there with the administrator's account from step 3, for example to change a password. Its name and password are in the Secret `keycloak-bootstrap-admin`.

Krateo sets the client and the settings from your values file back if you change them here. Everything else stays as you leave it.

Don't delete a group or the realm here. With a group, its people lose their membership. With the realm, all accounts are lost.

## Next steps

- [Back up the sign-in database](../06-operations/backup-and-disaster-recovery.md). Do this before real people depend on it.
- [From sign-in to kubeconfig](./from-sign-in-to-kubeconfig.md) explains what happens after the sign-in.
