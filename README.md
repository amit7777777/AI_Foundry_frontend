# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## AKS deployment

The GitHub Actions workflow at `.github/workflows/ci_cd.yaml` builds and lints
the frontend on pushes and pull requests to `main`. On `main`, it also builds
the Docker image, pushes it to the existing Azure Container Registry (ACR),
and deploys it to the existing AKS cluster. The backend must be deployed first:
the frontend's Nginx routes `/api/` to the backend's internal Kubernetes
Service, while serving the React app for all other paths.

Set `AZURE_DEPLOY_ENABLED=true` as a repository Actions variable; the workflow
uses it to gate the deployment job. Set the other variables in this repository
or its `production` environment:

- `AZURE_ACR_NAME`
- `AZURE_RESOURCE_GROUP`
- `AZURE_AKS_NAME`

Add these as `production` environment secrets:

- `AZURE_CLIENT_ID`
- `AZURE_TENANT_ID`
- `AZURE_SUBSCRIPTION_ID`

The Entra app used by `AZURE_CLIENT_ID` needs a GitHub OIDC federated
credential with issuer `https://token.actions.githubusercontent.com`,
audience `api://AzureADTokenExchange`, and the exact subject emitted by the
workflow's OIDC token for this repository's `production` environment. Do not
add a client secret. The GitHub deployment service principal needs `Reader` on
the subscription, `AcrPush` on the ACR, and `Azure Kubernetes Service Cluster
Admin Role` on the AKS cluster. AKS's kubelet identity already has `AcrPull`
on the ACR through Terraform.

The Kubernetes manifests are in `k8s/deployment.yaml`. The frontend runs as a
single Deployment behind its own public `LoadBalancer` Service. The Service
gets a separate public IP from the backend Service, which can incur additional
Azure charges. The frontend and backend endpoints currently use HTTP; configure
TLS and suitable access controls before production use.

After deployment, the workflow prints the frontend public endpoint and checks
`/healthz` plus the proxied `/api/health`. Open that endpoint in a browser to
use the app. The backend's public Service remains available separately.
"# AI_Foundry_frontend" 
