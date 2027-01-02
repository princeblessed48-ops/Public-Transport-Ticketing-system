import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TicketDetail from "./TicketDetail";

const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock("../../services/api", () => ({
  default: { get: apiGet },
  apiError: () => "Request failed",
  unwrap: (response) => response.data,
}));

describe("TicketDetail", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    const futureDeparture = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const futureArrival = new Date(futureDeparture.getTime() + 2 * 60 * 60 * 1000);
    apiGet.mockResolvedValue({
      data: {
        success: true,
        message: "Ticket retrieved",
        data: {
          _id: "ticket-123",
          bookingId: "booking-123",
          ticketReference: "RT-123",
          paymentReference: "pay-ref-123",
          amount: 1250,
          status: "active",
          paymentStatus: "paid",
          trip: {
            departureTime: futureDeparture.toISOString(),
            arrivalTime: futureArrival.toISOString(),
            route: { origin: "Lagos", destination: "Ibadan" },
          },
        },
      },
    });
  });

  it("loads and displays the ticket detail page", async () => {
    render(
      <MemoryRouter initialEntries={["/tickets/ticket-123"]}>
        <Routes>
          <Route path="/tickets/:id" element={<TicketDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Lagos → Ibadan" })).toBeInTheDocument();
    expect(screen.getByText("RT-123")).toBeInTheDocument();
    expect(await screen.findByRole("timer", { name: "Time until departure" })).toBeInTheDocument();
    expect(apiGet).toHaveBeenCalledWith("/api/tickets/ticket-123");
  });

  it("copies the booking ID and payment reference", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(
      <MemoryRouter initialEntries={["/tickets/ticket-123"]}>
        <Routes>
          <Route path="/tickets/:id" element={<TicketDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Copy booking ID" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy payment reference" }));

    expect(writeText).toHaveBeenNthCalledWith(1, "booking-123");
    expect(writeText).toHaveBeenNthCalledWith(2, "pay-ref-123");
    expect(await screen.findByText("Payment reference copied.")).toBeInTheDocument();
  });

  it("warns that a missed departure is not refundable", async () => {
    apiGet.mockResolvedValueOnce({
      data: {
        success: true,
        message: "Ticket retrieved",
        data: {
          _id: "ticket-123",
          ticketReference: "RT-123",
          amount: 1250,
          status: "active",
          paymentStatus: "paid",
          trip: {
            departureTime: "2020-12-20T10:00:00.000Z",
            arrivalTime: "2020-12-20T12:00:00.000Z",
            route: { origin: "Lagos", destination: "Ibadan" },
          },
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/tickets/ticket-123"]}>
        <Routes>
          <Route path="/tickets/:id" element={<TicketDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Missed departures are not eligible for a refund/)).toBeInTheDocument();
  });
});
