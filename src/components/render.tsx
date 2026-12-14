"use client";

import { useState } from "react";
import { useMount } from "@hooks/use-mount";
import { createContext, PropsWithChildren, use } from "react";

type RenderValue = object | string | number | boolean | null | undefined;
type RenderProps<T extends RenderValue> = PropsWithChildren<{
  value?: T;
}>;

type RenderContextValue = {
  value?: RenderValue;
  provider: boolean;
  fallback: boolean;
  active: Set<RenderValue>;
  set: (active: RenderValue) => void;
  remove: (active: RenderValue) => void;
};

const RenderContext = createContext<RenderContextValue>({
  active: new Set(),
  fallback: false,
  provider: false,
  set: () => {},
  remove: () => {},
});

function useRender() {
  return use(RenderContext);
}

export function Render<T extends RenderValue>(context: RenderProps<T>) {
  const { children, value } = context;
  const [active, setActive] = useState(() => new Set<RenderValue>());

  const set = (value: RenderValue) => {
    setActive((state) => {
      const next = new Set(state);
      next.add(value);
      return next;
    });
  };

  const remove = (value: RenderValue) => {
    setActive((state) => {
      const next = new Set(state);
      next.delete(value);
      return next;
    });
  };

  const fallback = !active.has(value);
  return (
    <RenderContext.Provider value={{ value, fallback, provider: true, active, set, remove }}>
      {children}
    </RenderContext.Provider>
  );
}

type RenderContentProps<T extends RenderValue> = PropsWithChildren<{
  value: T;
  "data-slot"?: never;
}>;
function RenderContent<T extends RenderValue>(context: RenderContentProps<T>) {
  const { value, children, ...props } = context;
  const { fallback, ...store } = useRender();

  useMount(() => {
    store.set(value);
    return () => store.remove(value);
  });

  if (props["data-slot"] === value) return children;
  if (!fallback && store.value === value) return children;
}

function RenderIf(context: PropsWithChildren<{ value?: RenderValue }>) {
  const { children } = context;
  const { value, provider } = useRender();

  if (!provider && value) return children;
  if (value) return children;
}

function RenderElse(context: PropsWithChildren) {
  const { children } = context;
  const { value } = useRender();
  if (!value) return children;
}

function RenderFallback(context: PropsWithChildren) {
  const { children } = context;
  const { fallback } = useRender();
  if (fallback) return children;
  return null;
}

export default Object.assign(Render, {
  Content: RenderContent,
  Fallback: RenderFallback,
  If: RenderIf,
  Else: RenderElse,
});
