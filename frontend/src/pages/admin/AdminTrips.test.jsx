import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AdminTrips } from "./AdminPages";

const { apiGet, apiPost } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  default: {
    get: apiGet,
    post: apiPost,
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
});
