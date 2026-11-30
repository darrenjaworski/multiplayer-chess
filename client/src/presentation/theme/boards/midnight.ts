import { BoardOptions } from "../@types/BoardTheme";
import { generateTheme } from "./generateTheme";

/** Blue slate on misty blue. Closest to the original default. */
const midnightOptions: BoardOptions = {
  lightSquare: "#9DB4C8",
  darkSquare: "#4E6A85",
  coordOnLight: "#22313F",
  coordOnDark: "#F1F5F9",
};

export const midnight = generateTheme(midnightOptions);
