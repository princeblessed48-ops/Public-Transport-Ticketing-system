import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrivacyPolicy } from "./LegalPages";

const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock("../../services/api", () => ({
  default: { get: apiGet },
  apiError: () => "Request failed",
  unwrap: (response) => response.data,
}));

describe("Legal pages", () => {
  beforeEach(() => {
    apiGet.mockResolvedValue({
      data: {
        success: true,
        message: "Legal configuration retrieved",
        data: { effectiveDate: "2026-12-01", legalVersion: "1.0" },
      },
    });
  });

  it("shows the manually maintained last-updated date on policy pages", () => {
    render(<MemoryRouter><PrivacyPolicy /></MemoryRouter>);

    expect(screen.getByText(/Last updated 2 January 2027/)).toBeInTheDocument();
  });
});
