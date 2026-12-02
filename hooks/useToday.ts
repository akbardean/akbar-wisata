"use client";

import * as React from "react";
import { tanggalHariIni } from "@/lib/utils";

const subscribe = () => () => {};

export function useToday(): string {
  return React.useSyncExternalStore(subscribe, tanggalHariIni, () => "");
}
