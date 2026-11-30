import { ThemeProvider } from "@emotion/react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { theme } from "../../theme/theme";
import { GlobalStyles } from "../GlobalStyles";

describe("GlobalStyles", () => {
  it("lets board coordinates keep the colour their square gives them", () => {
    const { container } = render(
      <ThemeProvider theme={theme.dark}>
        <GlobalStyles />
        <div data-square="a1">
          <span style={{ color: "rgb(34, 49, 63)" }}>
            <span data-testid="label">1</span>
          </span>
        </div>
      </ThemeProvider>,
    );
    const label = container.querySelector(
      '[data-testid="label"]',
    ) as HTMLElement;

    // The app's text colour must not override a label drawn on a board square.
    expect(getComputedStyle(label).color).toBe("rgb(34, 49, 63)");
  });
});
