variable "app_service_plan_sku" {
  description = "App Service plan SKU (Linux). B1 is the cheapest with Always On; F1 works for experiments (then set always_on = false in 3-app)."
  type        = string
  default     = "B1"
}

variable "cosmos_serverless" {
  description = "Use a serverless Cosmos DB account (pay per request). Can't be combined with cosmos_free_tier."
  type        = bool
  default     = true
}

variable "cosmos_free_tier" {
  description = "Use the Cosmos DB free tier (one account per subscription, 1000 RU/s provisioned). Can't be combined with cosmos_serverless."
  type        = bool
  default     = false
}

variable "cosmos_mongo_version" {
  description = "Cosmos DB for MongoDB (RU) server version."
  type        = string
  default     = "7.0"
}

variable "mongo_database_name" {
  description = "Database the API uses (Mongo:DatabaseName). The API creates its collections and indexes at startup."
  type        = string
  default     = "conundrum"
}

variable "log_retention_days" {
  description = "Log Analytics retention in days (also covers Application Insights data)."
  type        = number
  default     = 30
}

variable "log_daily_quota_gb" {
  description = "Log Analytics daily ingestion cap in GB; -1 for no cap."
  type        = number
  default     = 1
}

variable "key_vault_purge_protection" {
  description = "Enable Key Vault purge protection. Irreversible: after a destroy the vault name stays reserved for the soft-delete period."
  type        = bool
  default     = false
}

variable "key_vault_soft_delete_days" {
  description = "Key Vault soft-delete retention (7-90 days)."
  type        = number
  default     = 7
}

variable "key_vault_secret_officer_ids" {
  description = "Extra Entra object ids (users, groups, CI service principals) granted Key Vault Secrets Officer. The identity running Terraform always gets it."
  type        = list(string)
  default     = []
}

variable "delete_locks_enabled" {
  description = "Put CanNotDelete locks on the Cosmos DB account and the Key Vault. Set false and apply before a deliberate teardown."
  type        = bool
  default     = false
}
