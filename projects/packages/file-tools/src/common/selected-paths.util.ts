/** Alfred may hand several selected files over as one tab-separated argument */
export function toSelectedPaths(inputs: string[]): string[] {
  return inputs.flatMap((input) => input.split('\t')).filter(Boolean);
}
