import { BoardOptions } from "../@types/BoardTheme";
import { generateTheme } from "./generateTheme";

/** Sage and deep moss. Warmer than slate; easy on the eyes. */
const mossOptions: BoardOptions = {
  lightSquare: "#B7C6A5",
  darkSquare: "#55714B",
  coordOnLight: "#2B3A22",
  coordOnDark: "#F4F7EF",
};

export const moss = generateTheme(mossOptions);
