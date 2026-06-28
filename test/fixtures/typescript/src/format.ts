export function format(msg: string): string {
  return `[${new Date().toISOString()}] ${msg}`;
}
