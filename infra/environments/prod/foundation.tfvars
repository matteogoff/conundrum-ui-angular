app_service_plan_sku = "B1"

cosmos_serverless = true

log_retention_days = 30
log_daily_quota_gb = 1

# Production data protection: purge-protected vault and a delete lock on Cosmos DB.
# Set delete_locks_enabled = false and apply before a deliberate teardown.
key_vault_purge_protection = true
key_vault_soft_delete_days = 90
delete_locks_enabled       = true
