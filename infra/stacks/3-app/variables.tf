variable "aspnetcore_environment" {
  description = "ASPNETCORE_ENVIRONMENT for the site. Never Development (Swagger, seeding defaults) or Testing (header sign-in)."
  type        = string
  default     = "Production"

  validation {
    condition     = !contains(["Development", "Testing"], var.aspnetcore_environment)
    error_message = "Development and Testing aren't safe for a deployed site (Testing accepts an X-Test-User header instead of a token)."
  }
}

variable "always_on" {
  description = "Keep the site loaded. Not available on the F1/D1 plans."
  type        = bool
  default     = true
}

variable "image_repository" {
  description = "Repository in the environment's registry that scripts/deploy-app.ps1 pushes to."
  type        = string
  default     = "conundrum"
}

variable "seed_presets" {
  description = "Insert the preset cipher templates at startup when none exist (Mongo:SeedPresets). New users get copies of them."
  type        = bool
  default     = true
}

variable "custom_domains" {
  description = "Host names bound to the site besides its default *.azurewebsites.net one, e.g. [\"conundrum.example.com\"]. Each needs its DNS records first and \"https://<domain>\" in 2-identity's extra_spa_origins."
  type        = list(string)
  default     = []

  validation {
    condition     = alltrue([for domain in var.custom_domains : can(regex("^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$", domain))])
    error_message = "Give bare lowercase host names (conundrum.example.com), not URLs."
  }
}
