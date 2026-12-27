/** A copy, because a Buffer is often a window on a larger pool, and its `buffer` would hand over the whole pool */
export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return new Uint8Array(bytes).buffer;
}
