import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-full bg-[#e2f1e6] px-3 py-1 text-xs font-semibold text-[#28613f]", className)} {...props} />;
}
