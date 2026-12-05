variable "extra_spa_origins" {
  description = "Origins besides the site's default *.azurewebsites.net one that may sign in, e.g. a custom domain or https://localhost:50700 for a dev host against this environment."
  type        = list(string)
  default     = []
}

variable "test_user_count" {
  description = "Number of test accounts created for automated tests."
  type        = number
  default     = 3
}

variable "test_user_domain" {
  description = "Domain for the test accounts' UPNs; null = the tenant's initial *.onmicrosoft.com domain."
  type        = string
  default     = null
}
