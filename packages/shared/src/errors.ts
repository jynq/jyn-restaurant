export const ERROR_CODES = [
  "invalid_order", "unknown_table", "empty_cart", "menu_changed", "invalid_quantity",
  "too_many_attempts", "table_queue_full", "not_found", "demo_expired", "demo_login",
  "kitchen_password_missing", "wrong_password", "kitchen_login_required", "unknown_status",
  "order_not_found", "status_conflict", "status_not_allowed", "network_unknown", "server_not_configured",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
