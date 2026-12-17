type JxaMain = (argv: string[]) => string;

/** A build with esbuild's `keepNames`, such as tsx, wraps each inner function in a call to `__name`, which JXA does not have */
const KEEP_NAMES_SHIM = 'const __name = (target) => target;';

/**
 * osascript calls `run` with the script arguments. Only the source of `main` goes into the script,
 * so `main` must hold every helper and constant that it uses.
 */
export function toJxaScript(main: JxaMain): string {
  const source = main.toString();

  return `${KEEP_NAMES_SHIM}\nfunction run(argv) {\n  return (${source})(argv);\n}`;
}
