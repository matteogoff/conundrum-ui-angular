terraform {
  required_version = ">= 1.9"

  required_providers {
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 3.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # Partial configuration: scripts/tf.ps1 passes environments/<env>/backend.hcl plus
  # key = "<env>/local.tfstate".
  backend "azurerm" {}
}

# Signs in as the Azure CLI user: needs rights to create app registrations.
provider "azuread" {}
