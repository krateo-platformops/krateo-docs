---
title: Configuring the portal
description: Give the portal your name, colors, logo and language, set the texts of the sign-in page and order the menu.
sidebar_position: 3
type: how-to
capability: '7.2'
---

You can make the portal your own in two places:

- **In the portal**, under **Settings**: colors, logo and default language. A change takes effect for everybody at their next page load.
- **In your values file**: what belongs to the installation, such as its name, the sign-in page and the menu's order. These changes need an upgrade.

You need an account in the group `admins` for the first, and the values file of your installation for the second. The guides call it `krateo-values.yaml`.

## Set colors, logo and language in the portal

Sign in as an administrator and open **Settings**, then the **Platform** tab. It has a card for each of these:

- **Theme:** colors, font, and light or dark mode. The preview next to the fields shows the result while you choose, and tells you whether the text is easy enough to read. **Primary color** changes buttons and links, **Gradient start** and **Gradient end** the background of the menu. Set both to the same color if you don't want a gradient.
- **Logo and symbol:** upload a PNG or SVG file of up to 100 KB, or give an `https://` address. The logo appears in the menu and on the sign-in page. Both have a dark background, so choose a light version of your logo. The symbol is a small square one for the browser tab and the folded menu.
- **Language:** English or Italian, for everybody who hasn't chosen a language of their own. The sign-in page has its own language menu.

Each card has its own **Save** button and asks you to confirm. Reload the page to see the change. A new logo can take two minutes until everybody sees it.

Empty fields keep Krateo's own look, and every card has a button to go back to the default. Upgrades don't touch what you set here.

## Give the installation a name

The same person may use a test and a production portal. A name in the header prevents mix-ups. Add it to `krateo-values.yaml`, under `componentValues`:

```yaml
componentValues:
  portal:
    platformName: Test
  frontend:
    login:
      installationName: Test
      headline: Your services, ready when you need them.
      subtitle: The self-service portal of Example Corp.
      highlights:
        - Order a database, an application or a whole environment
        - See what's running, and change it yourself
```

`platformName` shows the name in the header. Everything under `login` belongs to the sign-in page:

- `installationName`: the name, next to the title.
- `headline` and `subtitle`: your own text instead of Krateo's.
- `highlights`: up to five short phrases.

Everybody who can open the address can read the sign-in page, so don't put anything internal there.

Apply it:

```sh
VERSION=$(helm list -n krateo-system -f '^installer$' -o json | sed -E 's/.*"chart":"installer-([^"]+)".*/\1/')
helm upgrade installer oci://ghcr.io/krateo-platformops/charts/installer \
  --version $VERSION --namespace krateo-system --timeout 30m \
  -f krateo-values.yaml
```

After a minute or two, reload the portal.

## Change the order of the menu

The menu shows its pages in groups. `nav.groupOrder` sets their order, for example with administration first:

```yaml
componentValues:
  portal:
    nav:
      groupOrder: [Administration, Operations, Observability, Builders, Support]
```

A list replaces the default, so name all groups. A group without any page for the person who is signed in doesn't appear.

## Decide which pages there are, and who sees them

- **Which pages exist** follows from what you install. [Choose what to install](./choose-what-to-install.md) lists the optional features.
- **Who sees a page** is a setting of each page. [Add people and groups](../05-security/add-people-and-groups.md) shows it.
- **Pages of your own** are ordinary Kubernetes resources, like all the others. [Build a portal page](../02-self-service/03-portal-pages/build-a-portal-page.md) starts with an empty one.

## See what's set

The last card under **Settings**, **Platform** lists the values of the installation, and how to change each.

## Next steps

- [How the portal works](../02-self-service/portal-model-widgets-and-restactions.md)
- [Change a component's values safely](./change-a-component-s-values-safely.md)
