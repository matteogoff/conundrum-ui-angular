output "tenant_id" {
  description = "Tenant that holds the registrations."
  value       = data.azuread_client_config.current.tenant_id
}

output "api_client_id" {
  description = "API registration client id: AzureAd:ClientId in the server's appsettings.Development.json."
  value       = module.registrations.api_client_id
}

output "api_scope" {
  description = "Scope the SPA requests: apiScope in the client's auth.settings.development.ts."
  value       = module.registrations.api_scope
}

output "spa_client_id" {
  description = "SPA registration client id: clientId in the client's auth.settings.development.ts."
  value       = module.registrations.spa_client_id
}

output "spa_redirect_uris" {
  description = "Redirect URIs registered for the SPA."
  value       = local.spa_redirect_uris
}
