# Terraform state for the 'prod' environment (written by scripts/bootstrap-state.ps1).
# scripts/tf.ps1 adds key = "prod/<stack>.tfstate".
subscription_id      = "4694115f-d7e8-4b57-b703-e8b40cbef45f"
resource_group_name  = "rg-conundrum-tfstate"
storage_account_name = "stconundrumtf4694115f"
container_name       = "tfstate"
use_azuread_auth     = true
