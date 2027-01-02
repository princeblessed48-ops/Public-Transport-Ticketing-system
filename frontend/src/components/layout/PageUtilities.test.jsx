// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { PageScrollProgress } from "./PageUtilities";

const setPageSize = (height) => {
  Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: height });
  Object.defineProperty(document.body, "scrollHeight", { configurable: true, value: height });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 600 });
};

afterEach(cleanup);

describe("PageScrollProgress", () => {
  it.each(["/privacy", "/terms", "/refund-policy", "/faq"])("tracks long pages at %s", (path) => {
    setPageSize(1800);
    render(<MemoryRouter initialEntries={[path]}><PageScrollProgress /></MemoryRouter>);
    expect(screen.getByRole("progressbar", { name: "Page reading progress" })).toBeInTheDocument();
  });

  it("ignores short pages and non-policy routes", () => {
    setPageSize(700);
    render(<MemoryRouter initialEntries={["/privacy"]}><PageScrollProgress /></MemoryRouter>);
    expect(screen.queryByRole("progressbar")).toBeNull();
    cleanup();
    setPageSize(1800);
    render(<MemoryRouter initialEntries={["/trips"]}><PageScrollProgress /></MemoryRouter>);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("recalculates after navigation between legal pages", async () => {
    setPageSize(1800);
    render(
      <MemoryRouter initialEntries={["/privacy"]}>
        <PageScrollProgress />
        <Link to="/terms">Terms</Link>
      </MemoryRouter>,
    );
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    setPageSize(650);
    fireEvent.click(screen.getByRole("link", { name: "Terms" }));
    await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
  });
});