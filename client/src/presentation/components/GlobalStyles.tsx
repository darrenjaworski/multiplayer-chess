import { css, Global, useTheme } from "@emotion/react";
import { Theme } from "../theme/@types/Theme";

export const GlobalStyles = () => {
  const theme = useTheme() as Theme;

  const globalCss = css`
    body {
      margin: 0 auto;
      max-width: 560px;
      width: 90%;
    }
    html {
      font-family: Arial, Helvetica, sans-serif;
      background: ${theme.background};
    }
    h1,
    h2,
    h3,
    h4,
    h5,
    h6,
    p,
    span,
    label,
    legend {
      color: ${theme.colors.text};
    }
    a {
      color: ${theme.colors.secondary};
    }
    /* Board coordinates take the colour their square sets; the global span
       rule above would otherwise paint them in the app's text colour. */
    [data-square] span {
      color: inherit;
    }
  `;

  return <Global styles={globalCss} />;
};
