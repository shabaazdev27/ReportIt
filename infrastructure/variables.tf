# variables.tf - Input Variables for ReportIt Production Infrastructure

variable "project_id" {
  type        = string
  description = "The Google Cloud Project ID"
  default     = "reduce-carbon-footprint-613b1"
}

variable "region" {
  type        = string
  description = "The region where regional resources will be created"
  default     = "us-central1"
}
