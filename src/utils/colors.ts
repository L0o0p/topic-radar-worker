const enabled = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

function color(code: number, value: string): string {
  if (!enabled) {
    return value;
  }

  return `\u001b[${code}m${value}\u001b[0m`;
}

export const colors = {
  dim(value: string): string {
    return color(2, value);
  },
  red(value: string): string {
    return color(31, value);
  },
  green(value: string): string {
    return color(32, value);
  },
  yellow(value: string): string {
    return color(33, value);
  },
  blue(value: string): string {
    return color(34, value);
  },
  cyan(value: string): string {
    return color(36, value);
  },
  bold(value: string): string {
    return color(1, value);
  },
};
