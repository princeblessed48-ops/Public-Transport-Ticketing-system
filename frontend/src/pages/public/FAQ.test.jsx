import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import FAQ from "./FAQ";

describe("FAQ", () => {
  it("searches expandable answers and shows the manually set update date", () => {
    render(<MemoryRouter><FAQ /></MemoryRouter>);

    expect(screen.getByText("Last updated 2 January 2027")).toBeInTheDocument();
    const search = screen.getByRole("searchbox", { name: "Search FAQs" });
    fireEvent.change(search, { target: { value: "boarding QR" } });

    const answer = screen.getByText(/A boarding QR code is shown after payment is confirmed/);
    expect(answer.closest("details")).toBeInTheDocument();
    expect(screen.queryByText("What is the booking ID?")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Where can I find my boarding QR code?"));
    expect(answer.closest("details")).toHaveAttribute("open");
  });

  it("marks unresolved support details for owner confirmation", () => {
    render(<MemoryRouter><FAQ /></MemoryRouter>);

    expect(screen.getByText("[OWNER TO CONFIRM: support contact details]")).toBeInTheDocument();
  });
});