"use client";

import { useEffect, useEffectEvent } from "react";
import type { EffectCallback } from "react";

type Callback = () => Promise<unknown | (() => unknown | undefined)>;

export function useMount(callback: EffectCallback | Callback) {
  const handler = useEffectEvent(callback);

  useEffect(() => {
    const result = handler();

    return () => {
      if (typeof result !== "function") return;
      result();
    };
  }, []);
}

export default useMount;
