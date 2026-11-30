import { BoardOptions } from "../@types/BoardTheme";
import { generateTheme } from "./generateTheme";

/** Maple and walnut, the classic tournament board. */
const walnutOptions: BoardOptions = {
  lightSquare: "#F0DDBF",
  darkSquare: "#8E6240",
  coordOnLight: "#5A3B22",
  coordOnDark: "#FFF8EC",
};

export const walnut = generateTheme(walnutOptions);
