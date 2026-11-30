import "@emotion/react";
import { Theme as UserTheme } from "./presentation/theme/@types/Theme";

declare module "@emotion/react" {
  // Module augmentation: an empty extension is how Emotion learns our theme.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface Theme extends UserTheme {}
}
