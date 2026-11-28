import type { CSSProperties } from "react";
import { toast } from "sonner";

const missingFieldToastStyle: CSSProperties = {
  background: "linear-gradient(135deg, oklch(0.78 0.13 35), oklch(0.72 0.13 20))",
  borderColor: "oklch(0.7 0.12 28)",
  color: "var(--primary-foreground)",
};

export function toastMissingField(message: string) {
  return toast.error(message, { style: missingFieldToastStyle });
}
