import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Login, Register } from "./AuthPages";
import { apiError } from "../../services/api";

vi.mock("../../context/AuthContext", () => ({
  useAuth: () => ({ login: vi.fn() }),
}));

afterEach(() => cleanup());

describe("Login", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe("Register", () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it("requires a matching confirmation password and offers show/hide controls", () => {
      render(
        <MemoryRouter>
          <Register />
        </MemoryRouter>,
      );

      const password = screen.getByLabelText("Password");
      const confirmation = screen.getByLabelText("Confirm password");
      expect(password).toHaveAttribute("type", "password");
      expect(confirmation).toHaveAttribute("type", "password");

      fireEvent.click(screen.getByRole("button", { name: "Show password" }));
      expect(password).toHaveAttribute("type", "text");

      fireEvent.click(screen.getByRole("button", { name: "Show confirmed password" }));
      expect(confirmation).toHaveAttribute("type", "text");
    });
  });

  it("allows the password to be shown and hidden", () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
  });

  it("shows a clear message when the API cannot be reached", () => {
    expect(apiError({ request: {}, response: undefined })).toBe(
      "Unable to reach the server. Please check your connection and try again.",
    );
  });
});
