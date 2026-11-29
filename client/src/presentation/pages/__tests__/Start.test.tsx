import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderComponentWithRouter } from "../../../test-config/renderComponentWith";

// Navigation from the start page is covered in routing/__tests__/Routing.test.tsx.
describe("Start", () => {
  it("offers local and online play", () => {
    renderComponentWithRouter();
    expect(screen.getByText(/play locally/i)).toBeInTheDocument();
    expect(screen.getByText(/play online/i)).toBeInTheDocument();
  });
});
