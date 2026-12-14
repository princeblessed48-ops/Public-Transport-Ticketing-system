import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import ErrorBoundary from "./ErrorBoundary";

function PageThatFailsOnBrokenRoute() {
  const { pathname } = useLocation();
  if (pathname === "/broken") throw new Error("Page failed");
  return <h1>Routely home</h1>;
}

describe("ErrorBoundary", () => {
  it("recovers when the user follows the home link", async () => {
    render(
      <MemoryRouter initialEntries={["/broken"]}>
        <ErrorBoundary>
          <Routes>
            <Route path="*" element={<PageThatFailsOnBrokenRoute />} />
          </Routes>
        </ErrorBoundary>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("link", { name: "Go to Routely home" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Routely home" })).toBeInTheDocument();
    });
  });
});
