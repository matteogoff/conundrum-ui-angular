# Stack "local" — Entra sign-in for a dev host on this machine: the API and SPA app
# registrations only, with no Azure resources. Apply it on its own (no foundation stack), e.g.
#   ./infra/scripts/tf.ps1 -Environment dev -Stack local -Command apply
# then copy the client ids into the dev config (see infra/README.md, "Local sign-in").

data "azuread_client_config" "current" {}

locals {
  # Must match REDIRECT_PATH in the client (src/app/redirect-path.ts).
  spa_redirect_uris = [for origin in var.spa_origins : "${trimsuffix(origin, "/")}/redirect"]
}

module "registrations" {
  source = "../../modules/app-registrations"

  label             = "Conundrum (${var.environment}, local)"
  owners            = [data.azuread_client_config.current.object_id]
  spa_redirect_uris = local.spa_redirect_uris
}
