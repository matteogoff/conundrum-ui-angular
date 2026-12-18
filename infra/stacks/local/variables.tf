variable "spa_origins" {
  description = "Origins a local dev host signs in from. The default is the Angular host's dev server (npm start)."
  type        = list(string)
  default     = ["https://localhost:50700"]
}
