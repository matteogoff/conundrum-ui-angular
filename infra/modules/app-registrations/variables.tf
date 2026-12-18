variable "label" {
  description = "Display-name stem, e.g. \"Conundrum (prod)\". The registrations are \"<label> API\" and \"<label> Web\"."
  type        = string
}

variable "owners" {
  description = "Object ids of the registrations' owners."
  type        = list(string)
}

variable "spa_redirect_uris" {
  description = "The SPA's redirect URIs: \"<origin>/redirect\" for every origin it runs on (REDIRECT_PATH in the client)."
  type        = list(string)
}

variable "api_scope_value" {
  description = "The delegated scope the API exposes."
  type        = string
  default     = "Settings.ReadWrite"
}
