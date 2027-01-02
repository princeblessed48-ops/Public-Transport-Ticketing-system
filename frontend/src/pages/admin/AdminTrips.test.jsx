import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AdminTrips } from "./AdminPages";

const { apiGet, apiPost, apiPut } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  default: {
    get: apiGet,
    post: apiPost,
    put: apiPut,
  },
  apiError: () => "Request failed",
  unwrap: (response) => response.data,
}));

const routeResponse = {
  data: {
    success: true,
    message: "Routes retrieved",
    data: [{ _id: "route-1", origin: "Lagos", destination: "Ibadan", fare: 2500 }],
  },
};
const tripsResponse = {
  data: { success: true, message: "Trips retrieved", data: [], meta: { pages: 1 } },
};

function renderAdminTrips() {
  return render(
    <MemoryRouter initialEntries={["/admin/trips"]}>
      <Routes>
        <Route path="/admin/trips" element={<AdminTrips />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("AdminTrips vehicle selection", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    apiGet.mockReset();
    apiPost.mockReset();
    apiPut.mockReset();
    apiGet.mockImplementation((url) => Promise.resolve(url === "/api/routes" ? routeResponse : tripsResponse));
  });

  it("uses the selected vehicle to determine passenger capacity and trip payload", async () => {
    apiPost.mockResolvedValue({
      data: { success: true, message: "Trip created", data: {} },
    });
    renderAdminTrips();

    const vehicleSelect = screen.getByRole("combobox", { name: "Vehicle / seat layout" });
    fireEvent.change(vehicleSelect, { target: { value: "sharon-12" } });
    expect(screen.getByText(/11 passenger seats/)).toBeInTheDocument();

    fireEvent.change(vehicleSelect, { target: { value: "" } });
    expect(screen.getByRole("spinbutton", { name: "Passenger capacity" })).toHaveValue(11);
    fireEvent.change(vehicleSelect, { target: { value: "sharon-12" } });
    await screen.findByRole("option", { name: "Lagos → Ibadan" });
    fireEvent.change(screen.getByRole("combobox", { name: "Route" }), { target: { value: "route-1" } });
    fireEvent.change(screen.getByLabelText("Departure"), { target: { value: "2026-12-20T10:00" } });
    fireEvent.change(screen.getByLabelText("Arrival"), { target: { value: "2026-12-20T12:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Create trip" }));

    await waitFor(() => {
      expect(apiPost).toHaveBeenCalledWith("/api/trips", expect.objectContaining({
        route: "route-1",
        vehicleType: "sharon-12",
        availableSeats: 11,
      }));
    });
  });

  it("keeps the cancellation confirmation open when saving the cancelled status fails", async () => {
    const existingTripResponse = {
      data: {
        success: true,
        message: "Trips retrieved",
        data: [{
          _id: "trip-1",
          route: { _id: "route-1", origin: "Lagos", destination: "Ibadan", fare: 2500 },
          departureTime: "2026-12-20T10:00:00.000Z",
          arrivalTime: "2026-12-20T12:00:00.000Z",
          availableSeats: 11,
          vehicleType: "sharon-12",
          status: "scheduled",
        }],
        meta: { pages: 1 },
      },
    };
    apiGet.mockImplementation((url) => Promise.resolve(url === "/api/routes" ? routeResponse : existingTripResponse));
    apiPut.mockRejectedValue(new Error("network error"));
    renderAdminTrips();

    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Status" }), { target: { value: "cancelled" } });
    fireEvent.click(screen.getByRole("button", { name: "Update trip" }));

    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel trip" }));

    await waitFor(() => {
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      expect(within(dialog).getByRole("alert")).toHaveTextContent("Request failed");
    });
  });
});
