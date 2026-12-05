output "resource_group_name" {
  description = "Resource group of the site."
  value       = azurerm_linux_web_app.main.resource_group_name
}

output "web_app_name" {
  description = "App Service site name."
  value       = azurerm_linux_web_app.main.name
}

output "url" {
  description = "Site URL (SPA at /, API at /api)."
  value       = "https://${azurerm_linux_web_app.main.default_hostname}"
}

output "container_registry_name" {
  description = "Registry the site pulls its image from."
  value       = azurerm_container_registry.main.name
}

output "container_registry_login_server" {
  description = "Registry login server."
  value       = azurerm_container_registry.main.login_server
}

output "image_repository" {
  description = "Image repository the site runs."
  value       = var.image_repository
}
