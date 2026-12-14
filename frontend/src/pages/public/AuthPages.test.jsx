import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Login } from "./AuthPages";
import { apiError } from "../../services/api";

vi.mock("../../context/AuthContext", () => ({
  useAuth: () => ({ login: vi.fn() }),
}));

describe("Login", () => {
  beforeEach(() => {
    localStorage.clear();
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
