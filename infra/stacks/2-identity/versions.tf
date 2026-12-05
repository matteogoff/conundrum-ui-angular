terraform {
  required_version = ">= 1.9"

  required_providers {
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 3.0"
    }
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # Partial configuration: scripts/tf.ps1 passes environments/<env>/backend.hcl plus
  # key = "<env>/identity.tfstate".
  backend "azurerm" {}
}

# Signs in as the Azure CLI user: needs rights to create app registrations, users and
# tenant-wide consent (e.g. the tenant's Global Administrator).
provider "azuread" {}

provider "azurerm" {
  subscription_id     = var.subscription_id
  storage_use_azuread = true

  features {}
}
