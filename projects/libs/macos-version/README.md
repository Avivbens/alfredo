# macos-version

Selects logic per macOS version. Key each variant by the first major version it applies to:

```ts
const layout = pickByMacOsVersion({ 26: LAYOUT_26, 27: LAYOUT_27 }, await getMacOsMajorVersion());
```

A version without its own variant uses the closest older one. A version older than every variant uses the oldest one.
