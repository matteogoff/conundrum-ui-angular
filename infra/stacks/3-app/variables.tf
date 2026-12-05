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
