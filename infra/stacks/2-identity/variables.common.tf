# Shared by every stack — keep this file identical in 1-foundation, 2-identity, 3-app and local.
# Values come from environments/<env>/common.tfvars; scripts/tf.ps1 fills in the state_*
# values from environments/<env>/backend.hcl.

variable "subscription_id" {
  description = "Azure subscription that hosts the environment."
  type        = string
}

variable "environment" {
  description = "Environment name, e.g. prod, uat, beta. Part of every resource name."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9]{1,5}$", var.environment))
    error_message = "The environment must be 2-6 lowercase letters/digits starting with a letter (Key Vault names are capped at 24 characters)."
  }
}

variable "location" {
  description = "Azure region for the environment's resources."
  type        = string
  default     = "westus2"
}

variable "app_name" {
  description = "Application name used as the resource-name stem."
  type        = string
  default     = "conundrum"
}

variable "tags" {
  description = "Extra tags applied to every Azure resource."
  type        = map(string)
  default     = {}
}

variable "state_resource_group_name" {
  description = "Resource group of the Terraform state storage account (set by scripts/tf.ps1)."
  type        = string
}

variable "state_storage_account_name" {
  description = "Terraform state storage account (set by scripts/tf.ps1)."
  type        = string
}

variable "state_container_name" {
  description = "Terraform state blob container (set by scripts/tf.ps1)."
  type        = string
}
