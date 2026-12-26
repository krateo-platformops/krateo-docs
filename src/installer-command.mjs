// The `helm install` of the installer chart. Shared by <InstallerCommand> and the Markdown copy of each page.
export const installerCommand = (version, values) =>
  `helm install installer \\
  oci://ghcr.io/krateo-platformops/charts/installer \\
  --version ${version} \\
  --namespace krateo-system --create-namespace \\
  --timeout 30m${values ? ` \\\n  -f ${values}` : ''}`;
