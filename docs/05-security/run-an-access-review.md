---
title: Run an access review
description: Go through who holds which role, keep or revoke each grant in the portal, and take care of the revocations that need you.
sidebar_position: 11
type: how-to
---

Rights pile up over time: people change teams, projects end. In an access review you go through the existing role bindings and decide for each person and group whether they keep the role.

## Before you start

- You need a running platform and your values file, `krateo-values.yaml`.
- By default, only the group `admins` gets the page and the right to decide, so choose reviewers from this group.
- Revoking really takes the right away. Try your first review on a namespace where a mistake does no harm.

## 1. Switch reviews on

Add this to your values file. If a key is already there, such as `componentValues`, add only the lines below it:

```yaml title="krateo-values.yaml"
features:
  accessReview: true
valuesOwnedFeatures:
  - accessReview
componentValues:
  access-review:
    portal:
      enabled: true
    rbac:
      rebindableClusterRoles: [view]
```

`rebindableClusterRoles` is the list of cluster roles for which Krateo may take one person out of a binding that others share. List the roles that you give to your teams. The [last section](#when-a-revocation-needs-you) explains what happens with the others.

:::warning[Keep strong roles off the list]
For the roles on this list, the review's controller gets the right to change who holds them. So don't add `cluster-admin`.
:::

Apply the file with the version you already run:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version $VERSION --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

After a minute or two, **Access reviews** appears in the menu under **Administration**. Reload the portal to see it.

## 2. Start a review

Open **Access reviews** and fill in the form:

| Field | What to enter |
|---|---|
| **Campaign name** | A short name, such as `shop-review`. You can't change it later |
| **Reviewers** | The user names of the reviewers. Press Enter after each one |
| **Title**, under the optional settings | What the list shows |
| **Namespaces to review**, under the optional settings | The namespaces, with Enter after each one. If you leave it empty, the review covers all namespaces |

Submit the form and confirm with **Start review**. Krateo notes who holds which role at this moment and shares the grants out among the reviewers. Role bindings that are created later aren't part of this review.

You can also start a review with `kubectl`:

```yaml
apiVersion: accessreview.krateo.io/v1alpha1
kind: AccessReviewCampaign
metadata:
  name: shop-review
spec:
  title: Who may work in the shop
  scope:
    namespaces: [shop]
  reviewers:
    - name: admin
  storageNamespace: krateo-system
```

## 3. Decide

Open the review from the list. Each line is one person or group with one role. Choose **Approve** if they still need the role, or **Revoke** if they don't, and confirm. You can decide only on the lines that are assigned to you, and you can't change a decision afterwards.

A group is a single line. The review doesn't show who is in it. Check that where you manage the group, for example at your identity provider.

After a **Revoke**, Krateo takes the person out of the role binding within a few minutes. If nobody else is left in the binding, Krateo deletes it.

## 4. Read the report

The review closes once every line has a decision. Its page then shows what became of each grant, who decided and when. You can download the table.

The report also stays in the cluster if you delete the review. To read it there:

```sh
kubectl get configmap shop-review-evidence -n krateo-system \
  -o jsonpath='{.data.evidence\.json}'
```

It contains names of people, so share it only with those who may see them.

## When a revocation needs you

Krateo doesn't carry out every revocation. If a binding holds several people or groups and its role isn't in `rebindableClusterRoles`, Krateo leaves the binding as it is. **The person then still has access.**

The review closes nevertheless, and its page starts with the warning **revocation couldn't be applied and needs a person**. The table below it names the person and the binding. In the list of all reviews, such a revocation is counted under **Revoked** as well, so always open the review itself.

Take the person out by hand:

1. Open the binding, and delete the lines of this person under `subjects`:

   ```sh
   kubectl edit rolebinding team-edit -n shop
   ```

2. Check that the right is gone. This must print `no`:

   ```sh
   kubectl auth can-i create deployments -n shop --as lucia
   ```

If it still prints `yes`, the person has the right through another binding or a group.

## Next steps

- [Governance, policy and access reviews](./governance-policy-and-access-reviews.md)
- [Add people and groups](./add-people-and-groups.md)
