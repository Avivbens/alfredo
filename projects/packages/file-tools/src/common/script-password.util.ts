/**
 * The password goes into the script text, which osascript reads over stdin. As a script argument it would sit on the
 * command line, where `ps` shows it to every user of the Mac. JSON is a valid JavaScript string literal.
 */
export function withPassword(script: string, password: string): string {
  const literal = JSON.stringify(password);

  return `const PASSWORD = ${literal};\n${script}`;
}
