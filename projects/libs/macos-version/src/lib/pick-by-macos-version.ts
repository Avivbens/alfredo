/** Keyed by the first macOS major version that each variant applies to. */
export type MacOsVariants<T> = Readonly<Record<number, T>>;

export function pickByMacOsVersion<T>(variants: MacOsVariants<T>, majorVersion: number): T {
  const entries = Object.entries(variants).map(([version, variant]) => ({ version: Number(version), variant }));
  const newestFirst = entries.sort((a, b) => b.version - a.version);
  const match = newestFirst.find(({ version }) => version <= majorVersion) ?? newestFirst.at(-1);

  if (!match) {
    throw new Error('No macOS variants were given');
  }

  return match.variant;
}
