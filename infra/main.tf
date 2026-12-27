terraform {
  required_version = ">= 1.5.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.22"
    }
  }
}

variable "account_id" {
  type        = string
  description = "Cloudflare account ID."
}

variable "worker_name" {
  type        = string
  default     = "kedamaru"
  description = "Name used by Wrangler and the optional custom domain."
}

variable "site_origin" {
  type        = string
  description = "Canonical HTTPS origin of the store."
  validation {
    condition     = can(regex("^https://[^/?#]+$", var.site_origin))
    error_message = "Use the HTTPS origin without a path or trailing slash."
  }
}

variable "custom_domain" {
  description = "Set after the first deployment when the site uses a domain in this Cloudflare account."
  type = object({
    hostname = string
    zone_id  = string
  })
  default = null
}

variable "video_base_url" {
  type        = string
  default     = ""
  description = "HTTPS directory serving basics-1.mp4 through basics-7.mp4."
}

variable "support_email" {
  type    = string
  default = ""
}

resource "cloudflare_d1_database" "store" {
  account_id            = var.account_id
  name                  = "${var.worker_name}-store"
  primary_location_hint = "apac"

  lifecycle {
    prevent_destroy = true
  }
}

variable "use_r2" {
  type        = bool
  default     = true
  description = "Use R2 for uploaded images. Set to false to store images in D1."
}

resource "cloudflare_r2_bucket" "media" {
  count         = var.use_r2 ? 1 : 0
  account_id    = var.account_id
  name          = "${var.worker_name}-media"
  location      = "apac"
  jurisdiction  = "default"
  storage_class = "Standard"

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_workers_custom_domain" "store" {
  count      = var.custom_domain == null ? 0 : 1
  account_id = var.account_id
  hostname   = var.custom_domain.hostname
  service    = var.worker_name
  zone_id    = var.custom_domain.zone_id

  lifecycle {
    precondition {
      condition     = var.site_origin == "https://${var.custom_domain.hostname}"
      error_message = "The custom domain must match site_origin."
    }
  }
}

output "worker_config" {
  value = {
    account_id     = var.account_id
    worker_name    = var.worker_name
    d1_name        = cloudflare_d1_database.store.name
    d1_id          = cloudflare_d1_database.store.id
    media_bucket   = try(cloudflare_r2_bucket.media[0].name, null)
    site_origin    = var.site_origin
    video_base_url = var.video_base_url
    support_email  = var.support_email
    workers_dev    = endswith(var.site_origin, ".workers.dev")
  }
}
