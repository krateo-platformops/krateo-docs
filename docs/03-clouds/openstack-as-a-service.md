---
title: OpenStack as a service
description: OpenStack services are exposed as blueprints, so a tenant can request compute, networking, volumes and bare metal from the same portal..
sidebar_position: 4
type: explanation
status: draft
capability: '2.3'
audience: [eval, plat, sre, sec, fin]
---

:::info[Draft]
This page is an outline. It isn't written yet.
:::

OpenStack services are exposed as blueprints, so a tenant can request compute, networking, volumes and bare metal from the same portal.

## Components

- [openstack-capabilities](/components/clouds/openstack-blueprint): chart
- [krateo-openstack-blueprint](/components/clouds/openstack-blueprint)
- [openstack-nova-provider-kog](/components/clouds/openstack-nova)
- openstack-neutron-operator-kog
- [openstack-ironic-operator-kog](/components/clouds/openstack-ironic)
- openstack-keystone-operator-kog
- openstack-glance-operator-kog
- openstack-cinder-provider-kog
- openstack-network-blueprint
- openstack-volume-blueprint
