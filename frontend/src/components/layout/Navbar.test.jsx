// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Navbar from "./Navbar";

const { authState } = vi.hoisted(() => ({
  authState: { user: null, isAuthenticated: false, logout: vi.fn() },
}));

vi.mock("../../context/AuthContext", () => ({ useAuth: () => authState }));

const renderNavbar = () => render(
  <MemoryRouter initialEntries={["/"]}>
    <Navbar />
    <Routes><Route path="*" element={<div>Page content</div>} /></Routes>
  </MemoryRouter>,
);

afterEach(() => {
  cleanup();
  authState.user = null;
  authState.isAuthenticated = false;
  localStorage.removeItem("routely-theme");
  delete document.documentElement.dataset.theme;
  document.documentElement.style.removeProperty("color-scheme");
});

describe("mobile navigation", () => {
  it("closes on Escape and restores focus to the toggle", () => {
    renderNavbar();
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(toggle);
  });

  it("closes on route changes and includes links for each role", () => {
    renderNavbar();
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("link", { name: "Log in" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    authState.isAuthenticated = true;
    authState.user = { role: "conductor" };
    cleanup();
    renderNavbar();
    expect(screen.getByRole("button", { name: "Open navigation menu" })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(screen.getByRole("link", { name: "Validate tickets" })).toBeInTheDocument();
  });

  it("persists the selected theme and applies its color scheme", () => {
    renderNavbar();
    fireEvent.change(screen.getByRole("combobox", { name: "Color theme" }), { target: { value: "dark" } });

    expect(localStorage.getItem("routely-theme")).toBe("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });
});