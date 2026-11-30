import "@testing-library/jest-dom/vitest";
import ReactModal from "react-modal";

// #root doesn't exist in tests...
import { vi } from "vitest";
vi.spyOn(ReactModal, "setAppElement").mockImplementation(() => {});
vi.mock("socket.io-client");
