# The Conundrum API and SPA app registrations, shared by stacks/2-identity (a deployed
# environment) and stacks/local (sign-in for a local dev host).

terraform {
  required_providers {
    azuread = {
      source = "hashicorp/azuread"
    }
    random = {
      source = "hashicorp/random"
    }
  }
}

# --- API ---------------------------------------------------------------------------------
# The server validates v2 access tokens for this registration (AzureAd:ClientId, tenant "common").

resource "random_uuid" "settings_scope" {}

resource "azuread_application" "api" {
  display_name     = "${var.label} API"
  owners           = var.owners
  sign_in_audience = "AzureADandPersonalMicrosoftAccount"

  api {
    # Personal Microsoft accounts only get v2 tokens.
    requested_access_token_version = 2

    oauth2_permission_scope {
      id                         = random_uuid.settings_scope.result
      value                      = var.api_scope_value
      type                       = "User"
      enabled                    = true
      admin_consent_display_name = "Read and write Conundrum cipher settings"
      admin_consent_description  = "Lets the app read, create, change and delete the signed-in user's cipher settings and encrypt with them."
      user_consent_display_name  = "Read and write your Conundrum cipher settings"
      user_consent_description   = "Lets the app read, create, change and delete your cipher settings and encrypt with them."
    }
  }

  # Set by azuread_application_identifier_uri below (it needs the client id).
  lifecycle {
    ignore_changes = [identifier_uris]
  }
}

resource "azuread_application_identifier_uri" "api" {
  application_id = azuread_application.api.id
  identifier_uri = "api://${azuread_application.api.client_id}"
}

resource "azuread_service_principal" "api" {
  client_id = azuread_application.api.client_id
  owners    = var.owners
}

# --- SPA ---------------------------------------------------------------------------------
# MSAL in the Angular host (src/app/auth.config.ts); auth-code + PKCE, redirect URI per origin.

resource "azuread_application" "spa" {
  display_name     = "${var.label} Web"
  owners           = var.owners
  sign_in_audience = "AzureADandPersonalMicrosoftAccount"

  api {
    requested_access_token_version = 2
  }

  single_page_application {
    redirect_uris = var.spa_redirect_uris
  }

  required_resource_access {
    resource_app_id = azuread_application.api.client_id

    resource_access {
      id   = random_uuid.settings_scope.result
      type = "Scope"
    }
  }
}

resource "azuread_service_principal" "spa" {
  client_id = azuread_application.spa.client_id
  owners    = var.owners
}

# Users aren't asked to consent to the API scope when signing in through the SPA.
resource "azuread_application_pre_authorized" "spa" {
  application_id       = azuread_application.api.id
  authorized_client_id = azuread_application.spa.client_id
  permission_ids       = [random_uuid.settings_scope.result]
}
