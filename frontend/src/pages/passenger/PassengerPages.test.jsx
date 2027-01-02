import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Trips, TripDetails } from "./PassengerPages";
import { expandVehicleLayout } from "../../utils/vehicleLayouts";

const { apiGet, apiPost, authState } = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn(), authState: { user: null } }));
vi.mock("../../services/api", () => ({
  default: {
    get: apiGet,
    post: apiPost,
  },
  apiError: (error) => error.response?.data?.message || "Request failed",
  unwrap: (response) => response.data,
}));
vi.mock("../../context/AuthContext", () => ({ useAuth: () => authState }));

const makeTripResponse = (occupiedSeats = []) => ({
  data: {
    success: true,
    message: "Trip retrieved",
    data: {
      _id: "trip-123",
      departureTime: "2026-12-20T10:00:00.000Z",
      arrivalTime: "2026-12-20T12:00:00.000Z",
      availableSeats: 16,
      status: "scheduled",
      seatLayout: { rows: 4, columns: 4 },
      seatMap: { rows: 4, columns: 4, occupiedSeats },
      route: { origin: "Lagos", destination: "Ibadan", fare: 1250 },
    },
  },
});

function renderTripDetails() {
  return render(
    <MemoryRouter initialEntries={["/trips/trip-123"]}>
      <Routes>
        <Route path="/trips/:id" element={<TripDetails />} />
      </Routes>
    </MemoryRouter>,
  );
}

function renderTrips() {
  return render(
    <MemoryRouter initialEntries={["/trips"]}>
      <Routes>
        <Route path="/trips" element={<Trips />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Trips search filters", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    apiGet.mockReset();
    apiGet.mockResolvedValue({
      data: { success: true, message: "Trips retrieved", data: [], meta: { pages: 1 } },
    });
  });

  it("searches by origin, destination, and travel date", async () => {
    renderTrips();

    fireEvent.change(screen.getByRole("textbox", { name: "Origin" }), { target: { value: "Lagos" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Destination" }), { target: { value: "Ibadan" } });
    fireEvent.change(screen.getByLabelText("Travel day"), { target: { value: "2027-01-03" } });

    await waitFor(() => {
      expect(apiGet).toHaveBeenLastCalledWith("/api/trips", expect.objectContaining({
        params: expect.objectContaining({
          origin: "Lagos",
          destination: "Ibadan",
          date: "2027-01-03",
          status: "scheduled",
        }),
      }));
    });
  });
});

describe("TripDetails", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    apiGet.mockReset();
    apiPost.mockReset();
    authState.user = null;
  });

  it("shows the labelled 4x4 layout with driver seats and no seat 8", async () => {
    apiGet.mockResolvedValue(makeTripResponse());
    renderTripDetails();

    expect(await screen.findByRole("heading", { name: "Lagos → Ibadan" })).toBeInTheDocument();
    expect(screen.getAllByLabelText("Driver seat, unavailable")).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Seat 3-4,/ })).toBeInTheDocument();
    expect(screen.getByLabelText("No seat 8")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Seat 16,/ })).toBeInTheDocument();
  });

  it("limits ticket quantity to remaining bookable seats, not the physical seat count", async () => {
    apiGet.mockResolvedValue(makeTripResponse(["3-4", "5", "6", "7", "9", "10", "11", "12", "13", "14", "15"]));
    renderTripDetails();

    const quantity = await screen.findByRole("combobox", { name: "Tickets" });
    expect(within(quantity).getAllByRole("option")).toHaveLength(1);
    expect(within(quantity).getByRole("option", { name: "1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Seat 16,/ })).toBeEnabled();
    expect(screen.getByText("1", { selector: ".detail-grid strong" })).toBeInTheDocument();
  });

  it("disables booking when the passenger seats are all occupied", async () => {
    apiGet.mockResolvedValue(makeTripResponse(["3-4", "5", "6", "7", "9", "10", "11", "12", "13", "14", "15", "16"]));
    renderTripDetails();

    const quantity = await screen.findByRole("combobox", { name: "Tickets" });
    expect(quantity).toBeDisabled();
    expect(within(quantity).getByRole("option", { name: "No seats available" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to secure payment" })).toBeDisabled();
  });

  it("renders the selected vehicle layout and seat positions", async () => {
    const layout = expandVehicleLayout("sharon-12");
    apiGet.mockResolvedValue({
      data: {
        success: true,
        message: "Trip retrieved",
        data: {
          _id: "trip-123",
          departureTime: "2026-12-20T10:00:00.000Z",
          arrivalTime: "2026-12-20T12:00:00.000Z",
          availableSeats: layout.passengerCapacity,
          vehicleType: "sharon-12",
          status: "scheduled",
          seatLayout: { rows: layout.rows.length, columns: layout.columns },
          seatMap: {
            rows: layout.rows.length,
            columns: layout.columns,
            seatRows: layout.rows,
            seats: layout.seats,
            label: layout.label,
            occupiedSeats: [],
          },
          route: { origin: "Lagos", destination: "Ibadan", fare: 1250 },
        },
      },
    });
    renderTripDetails();

    expect(await screen.findByText(layout.label)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Seat 1, aisle, available" })).toBeInTheDocument();
    expect(screen.getByLabelText("Driver seat, unavailable")).toBeInTheDocument();
    expect(screen.getByText("DOOR →")).toBeInTheDocument();
  });

  it("lets signed-in unverified users resend their verification email", async () => {
    apiGet.mockResolvedValue(makeTripResponse());
    apiPost.mockResolvedValue({ data: { success: true, message: "Verification email sent", data: null } });
    authState.user = { emailVerified: false };
    renderTripDetails();

    fireEvent.click(await screen.findByRole("button", { name: "Resend verification email" }));

    expect(apiPost).toHaveBeenCalledWith("/api/auth/verify-email/resend");
    expect(await screen.findByText("Verification email sent")).toBeInTheDocument();
  });

  it("shows the resend action when booking is blocked by email verification", async () => {
    apiGet.mockResolvedValue(makeTripResponse());
    apiPost.mockRejectedValueOnce({ response: { status: 403, data: { message: "Verify your email address before booking" } } });
    renderTripDetails();

    fireEvent.click(await screen.findByRole("button", { name: /Seat 3-4,/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue to secure payment" }));

    expect(await screen.findByText("Verify your email address before booking")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend verification email" })).toBeInTheDocument();
  });
});
