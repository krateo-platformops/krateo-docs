---
title: Build a provider in 15 minutes
description: Run a complete small controller written in Go with Krateo's provider library, change it, and learn the four methods you write for your own.
sidebar_position: 8
type: tutorial
---

Use this when Krateo can't generate a controller for a service: it has no REST API, or managing one object takes logic that a RestDefinition can't describe. [How Krateo connects to a cloud](./how-krateo-connects-to-a-cloud.md) helps you decide. If the service has a REST API, start with [Manage any REST API](./manage-any-rest-api.md), which needs no code.

The Go library `provider-runtime` does the part that every controller has in common: watching resources, retrying, reporting conditions and events, and cleaning up on deletion. You write four methods that talk to your service. In this tutorial you run a finished example, watch it work, and change it.

You need Go 1.26 or newer, Git, `kubectl`, and a cluster where you may create CRDs. A new kind cluster is enough; Krateo doesn't have to be installed.

## 1. Run the example

The example manages a `Greeting`. Its "service" is a map in the program's memory, so there is nothing else to set up:

```sh
git clone --depth 1 --branch v1.36.0 https://github.com/krateo-platformops/provider-runtime.git
cd provider-runtime/examples/greeting-controller

kubectl apply -f crd.yaml
go build -o greeting-controller .
./greeting-controller 2> controller.log &
CONTROLLER=$!
```

The first build downloads the dependencies and takes a few minutes. The controller now runs on your machine and works on the cluster in your kubeconfig. Create a greeting:

```sh
kubectl apply -f greeting.yaml
kubectl wait greeting hello --for=condition=Ready --timeout=60s
```

Look at what the library added to the resource:

```sh
kubectl get greeting hello -o yaml
```

- **`Ready`** says whether the object in the service is usable. Your code decides this.
- **`Synced`** says whether the last pass of the controller worked. The library sets it.
- **`krateo.io/external-name`** is the object's name in the service. Your code sets it when it creates the object.
- **The finalizer** keeps the resource until the object in the service has been deleted.

## 2. Watch it repair a difference

Change the message, and look at what the controller did:

```sh
kubectl patch greeting hello --type merge -p '{"spec":{"message":"Hello again"}}'
sleep 5
grep "external resource" controller.log
```

The log shows two lines: the resource was created, then updated.

## 3. Read the four methods

Open `main.go` and find the type `external`. These four methods are all that is specific to the service:

| Method | What it must do |
|---|---|
| `Observe` | Look the object up. Say whether it exists and whether it matches the `spec`, and set `Ready`. Change nothing. |
| `Create` | Create the object, and record its name or ID on the resource. |
| `Update` | Make the existing object match the `spec`. |
| `Delete` | Delete the object. If it's already gone, that's a success. |

The library calls `Observe` first, on every change and once a minute, and then the method that fits the answer:

```go
if !exists {
    // The library calls Create next.
    return reconciler.ExternalObservation{ResourceExists: false}, nil
}
if got != g.Spec.Message {
    // The library calls Update next.
    return reconciler.ExternalObservation{ResourceExists: true, ResourceUpToDate: false}, nil
}
// Nothing to do.
return reconciler.ExternalObservation{ResourceExists: true, ResourceUpToDate: true}, nil
```

A fifth method, `Connect`, runs before them. It reads the credentials the resource points to, and returns a client for the service.

## 4. Change it

Make the controller refuse to call an empty greeting ready. In `Observe`, find this line:

```go
	g.SetConditions(prv1.Available())
```

Replace it with:

```go
	if g.Spec.Message == "" {
		g.SetConditions(prv1.Unavailable().WithMessage("the greeting has no message"))
	} else {
		g.SetConditions(prv1.Available())
	}
```

Stop the controller, build it again and start it:

```sh
kill $CONTROLLER
go build -o greeting-controller .
./greeting-controller 2> controller.log &
CONTROLLER=$!
```

Then empty the message:

```sh
kubectl patch greeting hello --type merge -p '{"spec":{"message":""}}'
kubectl wait greeting hello --for=condition=Ready=false --timeout=60s
kubectl get greeting hello -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}{"\n"}'
```

It prints your sentence, `the greeting has no message`. In the portal and in a composition's status, that is the text people see when something isn't ready, so write it for them.

## 5. Clean up

```sh
kubectl delete greeting hello
kill $CONTROLLER
kubectl delete -f crd.yaml
```

Delete the resource while the controller is still running. Without it, nobody deletes the object in the service, and the resource stays.

## Rules for your own provider

- **"Not found" is an answer, not an error.** If the object doesn't exist, return `ResourceExists: false` and no error. If you return an error, the library never calls `Create`.
- **"Not ready yet" still means it exists.** While the service is setting the object up, return `ResourceExists: true` and set `Ready` to unavailable with a message. Otherwise the library creates it again.
- **Find the object by something you know before you create it**, such as its name or a label. If the connection breaks right after a create, the controller can then find the object instead of creating a second one.
- **Keep secrets out of errors.** An error's text ends up in the resource's status, in events and in logs. Report a status code, not the response body or a header.

## Next steps

- [provider-runtime](/components/clouds/provider-runtime): the library's reference, with rate limits, tracing and tests for the `Ready` rule
- [Give a provider its credentials](./give-a-provider-its-credentials.md)
- To run your controller in the cluster, build an image and package it with its CRD as a Helm chart, like any other controller.
