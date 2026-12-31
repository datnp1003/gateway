import { Ban, CircleAlert, CircleCheck, Unlink } from "lucide-react"

/** How the gateway records a call: [label, chip tone, icon]. */
export const OUTCOMES = {
  upstream_response: ["Backend đã trả lời", "success", CircleCheck],
  gateway_rejected: ["Gateway từ chối", "warning", Ban],
  network_failure: ["Lỗi mạng", "danger", CircleAlert],
  gateway_failure: ["Lỗi Gateway", "danger", CircleAlert],
  client_disconnected: ["Client ngắt kết nối", "neutral", Unlink],
}
