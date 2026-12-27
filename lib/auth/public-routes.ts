export function isUnauthenticatedServerEndpoint(pathname: string) {
  return pathname === "/api/health"
    || pathname === "/api/document-scan"
    || pathname === "/api/integrations/n8n/executions"
    || pathname === "/api/integrations/n8n/measurements"
    || pathname === "/api/measurement-sources/sync"
    || pathname === "/api/incidents/alerts";
}

export function isPublicIntegrationAsset(pathname: string) {
  return pathname.startsWith("/integrations/n8n/") && pathname.endsWith(".json");
}
