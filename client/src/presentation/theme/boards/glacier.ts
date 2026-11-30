import { BoardOptions } from "../@types/BoardTheme";
import { generateTheme } from "./generateTheme";

/** Ice white and steel blue. Crisp, and matches the light theme's cool greys. */
const glacierOptions: BoardOptions = {
  lightSquare: "#E8EEF3",
  darkSquare: "#5F7891",
  coordOnLight: "#34495E",
  coordOnDark: "#FFFFFF",
};

export const glacier = generateTheme(glacierOptions);
