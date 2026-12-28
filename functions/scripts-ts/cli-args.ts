/**
 * Reads the value of `--name value` from the command line.
 *
 * @param {string} name - Flag name without the leading dashes
 * @return {string | undefined} The value, or undefined if the flag is absent
 */
export function readFlag(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

/**
 * Tells whether a boolean flag such as `--apply` was passed.
 *
 * @param {string} name - Flag name without the leading dashes
 * @return {boolean} True if the flag is present
 */
export function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}
