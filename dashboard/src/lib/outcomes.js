import { Ban, CircleAlert, CircleCheck, Unlink } from "lucide-react"
import { t } from "./i18n.js"

/** How the gateway records a call: [label, chip tone, icon]. */
export const OUTCOMES = {
  upstream_response: [t("Backend responded", "Backend đã trả lời"), "success", CircleCheck],
  gateway_rejected: [t("Rejected by Gateway", "Gateway từ chối"), "warning", Ban],
  network_failure: [t("Network error", "Lỗi mạng"), "danger", CircleAlert],
  gateway_failure: [t("Gateway error", "Lỗi Gateway"), "danger", CircleAlert],
  client_disconnected: [t("Client disconnected", "Client ngắt kết nối"), "neutral", Unlink],
}
