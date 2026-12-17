type JxaMain = (argv: string[], ...values: string[]) => string;

/** A build with esbuild's `keepNames`, such as tsx, wraps each inner function in a call to `__name`, which JXA does not have */
const KEEP_NAMES_SHIM = 'const __name = (target) => target;';

/**
 * osascript calls `run` with the script arguments. Only the source of `main` goes into the script,
 * so `main` must hold every helper and constant that it uses.
 * `values` go into the script text, which osascript reads over stdin. A script argument sits on the command line,
 * where `ps` shows it to every user of the Mac, so a password is a value. JSON is a valid JavaScript string literal.
 */
export function toJxaScript(main: JxaMain, ...values: string[]): string {
  const source = main.toString();
  const literals = values.map((value) => JSON.stringify(value));
  const callArguments = ['argv', ...literals].join(', ');

  return `${KEEP_NAMES_SHIM}\nfunction run(argv) {\n  return (${source})(${callArguments});\n}`;
}
