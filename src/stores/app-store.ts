import { createStore } from "jotai";

/**
 * The app's single Jotai store. Components get it through <StoreProvider>; code outside React
 * (the chat transport, for one) reads and writes the same atoms with appStore.get and appStore.set.
 */
export const appStore = createStore();
