import { Theme } from "./@types/Theme";
import { glacier } from "./boards/glacier";
import { walnut } from "./boards/walnut";

// https://www.colourlovers.com/palette/4885813/%C7%9E%D0%B2Dvl%C9%B1vi11
export const lightTheme: Theme = {
  colors: {
    primary: "#CABFC3",
    secondary: "#DBBBBF",
    text: "#455565",
    disabled: "gray",
  },
  background: "#F6F7F9",
  boards: {
    walnut,
    glacier,
  },
};
