import { colors } from "./colors.js";

export const logger = {
  info(message: string): void {
    console.log(message);
  },
  warn(message: string): void {
    console.warn(colors.yellow(message));
  },
  error(message: string, error?: unknown): void {
    console.error(colors.red(message));
    if (error) {
      console.error(error);
    }
  },
};
