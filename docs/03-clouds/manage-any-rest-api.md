---
title: Manage any REST API
description: Turn a small practice cloud's REST API into a Kubernetes resource, without writing a controller, and watch Krateo create, repair and delete things in it.
sidebar_position: 7
type: tutorial
---

In this tutorial you teach Krateo to manage a service it has never heard of. The service is a tiny practice cloud that runs in your own cluster and rents out storage buckets, so you need no account anywhere. You write no controller: Krateo generates one from the API's OpenAPI document.

At the end, `kubectl apply` creates a bucket in the practice cloud, and Krateo puts the bucket back when somebody changes or deletes it behind its back.

You need the cluster from the [quickstart](../01-get-started/quickstart.md), or any cluster with Krateo installed, and `kubectl` and `curl`. It takes about 15 minutes.

## 1. Start the practice cloud

The practice cloud is one small Python program. It keeps its buckets in memory and accepts requests that carry the token `practice-token`:

```sh
kubectl create namespace practice-cloud

cat > server.py <<'EOF'
import http.server, itertools, json

buckets, ids = {}, itertools.count(1)

class Cloud(http.server.BaseHTTPRequestHandler):
    def answer(self, code, body=None):
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        if body is not None:
            self.wfile.write((json.dumps(body) + "\n").encode())

    def handle_request(self):
        if self.headers.get("Authorization") != "Bearer practice-token":
            return self.answer(401, {"error": "wrong or missing token"})
        length = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(length)) if length else {}
        path = self.path.split("?")[0].strip("/").split("/")
        if path == ["buckets"] and self.command == "GET":
            return self.answer(200, list(buckets.values()))
        if path == ["buckets"] and self.command == "POST":
            bucket = {**body, "id": f"b-{next(ids)}", "state": "active"}
            buckets[bucket["id"]] = bucket
            return self.answer(201, bucket)
        if len(path) == 2 and path[1] in buckets:
            if self.command == "PUT":
                buckets[path[1]].update(body)
            if self.command == "DELETE":
                del buckets[path[1]]
                return self.answer(204)
            return self.answer(200, buckets[path[1]])
        self.answer(404, {"error": "no such bucket"})

    do_GET = do_POST = do_PUT = do_DELETE = handle_request

http.server.ThreadingHTTPServer(("", 8080), Cloud).serve_forever()
EOF

kubectl create configmap server -n practice-cloud --from-file=server.py

kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: practice-cloud
  namespace: practice-cloud
spec:
  selector:
    matchLabels: {app: practice-cloud}
  template:
    metadata:
      labels: {app: practice-cloud}
    spec:
      containers:
        - name: server
          image: python:3.14-alpine
          command: [python, /app/server.py]
          ports:
            - containerPort: 8080
          volumeMounts:
            - {name: app, mountPath: /app}
      volumes:
        - name: app
          configMap: {name: server}
---
apiVersion: v1
kind: Service
metadata:
  name: practice-cloud
  namespace: practice-cloud
spec:
  selector: {app: practice-cloud}
  ports:
    - port: 8080
EOF
kubectl rollout status deployment/practice-cloud -n practice-cloud --timeout=5m
```

Forward it to port 8090 on your machine, in the background:

```sh
kubectl port-forward -n practice-cloud service/practice-cloud 8090:8080 > /dev/null &
```

Ask for the list of buckets:

```sh
curl -s -H "Authorization: Bearer practice-token" localhost:8090/buckets
```

The answer is `[]`: there are none yet.

## 2. Check that the API fits

Krateo can manage an API that lets it do four things: find or read an object, create it, change it, and delete it. The practice cloud offers all of them:

| What Krateo needs | Request | Action |
|---|---|---|
| Find a bucket by the name you gave it | `GET /buckets` | `findby` |
| Read one bucket | `GET /buckets/{id}` | `get` |
| Create a bucket | `POST /buckets` | `create` |
| Change a bucket | `PUT /buckets/{id}` | `update` |
| Delete a bucket | `DELETE /buckets/{id}` | `delete` |

Both `findby` and `get` are here because the cloud chooses each bucket's `id` itself. At first Krateo knows only the name, so it searches the list. Once it knows the `id`, it reads that one bucket.

The other thing Krateo needs is an OpenAPI document that describes these requests. Many services publish one. This is the practice cloud's:

```sh
cat > openapi.yaml <<'EOF'
openapi: 3.0.3
info:
  title: Practice cloud
  version: v1
servers:
  - url: http://practice-cloud.practice-cloud.svc.cluster.local:8080
security:
  - token: []
paths:
  /buckets:
    get:
      summary: List the buckets
      responses:
        "200":
          description: All buckets
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: "#/components/schemas/Bucket"
    post:
      summary: Create a bucket
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/NewBucket"
      responses:
        "201":
          description: The new bucket
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Bucket"
  /buckets/{id}:
    parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
    get:
      summary: Read a bucket
      responses:
        "200":
          description: The bucket
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Bucket"
        "404":
          description: No such bucket
    put:
      summary: Change a bucket
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/NewBucket"
      responses:
        "200":
          description: The changed bucket
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Bucket"
    delete:
      summary: Delete a bucket
      responses:
        "204":
          description: Deleted
components:
  securitySchemes:
    token:
      type: http
      scheme: bearer
  schemas:
    NewBucket:
      type: object
      required: [name, sizeGb]
      properties:
        name:
          type: string
          description: The bucket's name
        sizeGb:
          type: integer
          description: How much the bucket can hold, in GB
    Bucket:
      type: object
      properties:
        id:
          type: string
        name:
          type: string
        sizeGb:
          type: integer
        state:
          type: string
EOF

kubectl create configmap openapi -n practice-cloud --from-file=openapi.yaml
```

## 3. Write a RestDefinition

A RestDefinition tells Krateo which kind to create and which request does what. It is the table above, written as YAML:

```sh
kubectl apply -f - <<'EOF'
apiVersion: ogen.krateo.io/v1alpha1
kind: RestDefinition
metadata:
  name: buckets
  namespace: practice-cloud
spec:
  oasPath: configmap://practice-cloud/openapi/openapi.yaml
  resourceGroup: practice.example.com
  resource:
    kind: Bucket
    identifiers: [name]
    additionalStatusFields: [id, state]
    excludedSpecFields: [id]
    verbsDescription:
      - action: findby
        method: GET
        path: /buckets
      - action: get
        method: GET
        path: /buckets/{id}
      - action: create
        method: POST
        path: /buckets
      - action: update
        method: PUT
        path: /buckets/{id}
      - action: delete
        method: DELETE
        path: /buckets/{id}
EOF
kubectl wait restdefinition buckets -n practice-cloud --for=condition=Ready --timeout=5m
```

- `identifiers` names the fields that tell one bucket from another when Krateo searches the list.
- `additionalStatusFields` are values from the cloud's answers to keep in the resource's `status`. Krateo needs the `id` there to read, change and delete the bucket.
- `excludedSpecFields` keeps `id` out of the form, because the cloud chooses it.

Krateo has now created two kinds in your cluster and started a controller for them:

```sh
kubectl api-resources --api-group=practice.example.com
kubectl get deployment -n practice-cloud
```

`Bucket` is the resource itself. Its fields come from the OpenAPI document, descriptions included:

```sh
kubectl explain bucket.spec
```

`BucketConfiguration` holds what every request needs, such as the credentials.

## 4. Add credentials

Put the token into a Secret, and point a `BucketConfiguration` at it:

```sh
kubectl create secret generic practice-token -n practice-cloud \
  --from-literal=token=practice-token

kubectl apply -f - <<'EOF'
apiVersion: practice.example.com/v1alpha1
kind: BucketConfiguration
metadata:
  name: practice-account
  namespace: practice-cloud
spec:
  authentication:
    bearer:
      tokenRef:
        name: practice-token
        namespace: practice-cloud
        key: token
EOF
```

## 5. Create a bucket

```sh
cat > bucket.yaml <<'EOF'
apiVersion: practice.example.com/v1
kind: Bucket
metadata:
  name: photos
  namespace: practice-cloud
spec:
  name: photos
  sizeGb: 10
  configurationRef:
    name: practice-account
    namespace: practice-cloud
EOF
kubectl apply -f bucket.yaml
kubectl wait bucket photos -n practice-cloud --for=condition=Ready --timeout=5m
```

Ask the practice cloud whether it really has the bucket:

```sh
curl -s -H "Authorization: Bearer practice-token" localhost:8090/buckets
```

```json
[{"name": "photos", "sizeGb": 10, "id": "b-1", "state": "active"}]
```

The resource knows the `id` the cloud chose:

```sh
kubectl get bucket photos -n practice-cloud -o jsonpath='{.status.id}{"\n"}'
```

## 6. Change it, then break it

Make the bucket bigger. Change the resource, not the cloud:

```sh
kubectl patch bucket photos -n practice-cloud --type merge -p '{"spec":{"sizeGb":20}}'
```

After a few seconds the cloud's list shows `"sizeGb": 20`.

Now play the colleague who changes things by hand in the cloud's console, and delete the bucket directly:

```sh
curl -s -X DELETE -H "Authorization: Bearer practice-token" localhost:8090/buckets/b-1
```

Krateo compares every resource with the cloud every 3 minutes. Watch the list until the bucket is back, with 20 GB and a new `id`:

```sh
until curl -s -H "Authorization: Bearer practice-token" localhost:8090/buckets | grep photos; do sleep 5; done
```

## 7. Delete everything

Deleting the resource deletes the bucket in the cloud:

```sh
kubectl delete bucket photos -n practice-cloud
curl -s -H "Authorization: Bearer practice-token" localhost:8090/buckets
```

The list is empty again: `[]`. Now remove the rest:

```sh
kubectl delete bucketconfiguration practice-account -n practice-cloud
kubectl delete restdefinition buckets -n practice-cloud
kubectl delete namespace practice-cloud
kubectl delete crd bucketconfigurations.practice.example.com
pkill -f "port-forward -n practice-cloud"
```

The last two lines remove the kind for the configurations, which Krateo keeps, and stop the port-forward.

Delete in this order. The controller that cleans up in the cloud goes away with the RestDefinition, so the resources have to go first.

## Next steps

- [How Krateo connects to a cloud](./how-krateo-connects-to-a-cloud.md) explains what happened, and what to do when an API doesn't fit.
- [Give a provider its credentials](./give-a-provider-its-credentials.md) covers other ways to sign in, and changing a token.
- Put a `Bucket` into a Helm chart next to other resources, register the chart, and teams can order it like any service. The [quickstart](../01-get-started/quickstart.md) shows how to register one.
- The [oasgen-provider pages](/components/clouds/oasgen-provider) list every field of a RestDefinition.
