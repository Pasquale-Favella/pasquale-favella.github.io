import { atomWithStorage, createJSONStorage } from "jotai/utils";
import type { z } from "zod";

type SyncStorage<Value> = {
  getItem: (key: string, initialValue: Value) => Value;
  setItem: (key: string, value: Value) => void;
  removeItem: (key: string) => void;
  subscribe?: (key: string, callback: (value: Value) => void, initialValue: Value) => (() => void) | undefined;
};

/**
 * JSON in localStorage, read through a Zod schema: anything stale, malformed or tampered with reads
 * as the initial value instead of reaching the app. Changes made in other tabs are checked the same way.
 */
function schemaStorage<Value>(schema: z.ZodType<Value>): SyncStorage<Value> {
  // Without arguments, Jotai uses window.localStorage where it exists and falls back to the initial value on the server.
  const json = createJSONStorage<unknown>();
  const parse = (value: unknown, initialValue: Value) => {
    const result = schema.safeParse(value);
    return result.success ? result.data : initialValue;
  };
  return {
    getItem: (key, initialValue) => parse(json.getItem(key, initialValue), initialValue),
    setItem: (key, value) => json.setItem(key, value),
    removeItem: (key) => json.removeItem(key),
    subscribe: (key, callback, initialValue) => json.subscribe?.(key, (value) => callback(parse(value, initialValue)), initialValue),
  };
}

/**
 * A localStorage-backed atom validated by a Zod schema, kept in sync across tabs.
 *
 * `getOnInit` reads the stored value on first use; leave it off for atoms rendered on the server, so
 * the first client render matches the static HTML and the stored value applies right after mount.
 */
export function atomWithSchemaStorage<Value>(key: string, schema: z.ZodType<Value>, initialValue: Value, { getOnInit = false } = {}) {
  return atomWithStorage<Value>(key, initialValue, schemaStorage(schema), { getOnInit });
}
