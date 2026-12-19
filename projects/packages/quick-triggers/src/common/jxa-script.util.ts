type JxaMain = (argv: string[]) => unknown;

/**
 * osascript calls `run` with the script arguments. Only the source of `main` goes into the script,
 * so `main` must hold every helper and constant that it uses.
 */
export function toJxaScript(main: JxaMain): string {
  const source = main.toString();

  return `function run(argv) {\n  return (${source})(argv);\n}`;
}
