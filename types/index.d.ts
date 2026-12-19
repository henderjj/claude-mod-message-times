/** When a message was saved, in epoch milliseconds; null where none is known. */
export type Stamp = number | null

declare module 'claude-code' {
  interface PluginState {
    'message-times': {
      /** Keyed by a message's transcript row id or its API message id. */
      stamp: StateFamily<Stamp>
    }
  }
}
