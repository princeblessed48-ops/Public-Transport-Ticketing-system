import { afterEach, describe, expect, it, vi } from "vitest";
import { renderSeatMap, supportedVehicleTypes } from "../public/seat-map/seat-map.js";

const mountSeatMap = () => {
  document.body.innerHTML = '<div data-seat-map></div>';
  return document.querySelector("[data-seat-map]");
};

afterEach(() => {
  document.body.replaceChildren();
});

describe("vanilla seat-map generator", () => {
  it.each([
    ["sienna", 6],
    ["sharon-12", 11],
    ["sharon-16", 15],
    ["hiace-18", 17],
    ["coaster-30", 29],
    ["marcopolo-45", 44],
    ["marcopolo-59", 58],
    ["luxury-2x1", 29],
    ["peugeot-7", 6],
  ])("renders %s with its passenger seats and a non-clickable driver", (vehicle, expectedSeats) => {
    const grid = mountSeatMap();
    renderSeatMap(vehicle);

    expect(grid.querySelectorAll(".seat-map__seat--passenger, .seat-map__seat--fold-down")).toHaveLength(expectedSeats);
    expect(grid.querySelector(".seat-map__seat--driver")).toHaveAttribute("aria-disabled", "true");
    expect(grid.querySelector(".seat-map__aisle")).toBeInTheDocument();
    expect(grid.classList).toContain(`bus--${vehicle}`);
  });

  it("supports all requested types, accessible seat positions, states, and selection events", () => {
    const grid = mountSeatMap();
    const changed = vi.fn();
    grid.addEventListener("seatschange", changed);

    renderSeatMap("sharon-12", ["3"], {
      maxSeats: 1,
      heldSeats: ["4"],
      reservedSeats: ["5"],
      disabledSeats: ["6"],
    });

    expect(supportedVehicleTypes).toHaveLength(9);
    expect(grid.querySelector('[data-seat-number="3"]')).toHaveAttribute("data-state", "booked");
    expect(grid.querySelector('[data-seat-number="4"]')).toHaveAttribute("data-state", "held");
    expect(grid.querySelector('[data-seat-number="5"]')).toHaveAttribute("data-state", "reserved");
    expect(grid.querySelector('[data-seat-number="6"]')).toHaveAttribute("data-state", "disabled");
    const availableSeat = grid.querySelector('[data-state="available"]');
    expect(availableSeat).toHaveAttribute("data-position-type");
    expect(availableSeat).toHaveAttribute("aria-label", expect.stringMatching(/^Seat \d+, (window|middle|aisle), available$/));
    availableSeat.click();
    expect(availableSeat).toHaveAttribute("data-state", "selected");
    expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({
      detail: { seatNumbers: [availableSeat.dataset.seatNumber] },
    }));
    expect(grid.querySelector('[data-state="available"]')).toBeDisabled();
  });

  it("rejects unknown vehicle types with a clear error", () => {
    mountSeatMap();
    expect(() => renderSeatMap("unknown-bus")).toThrow("Unknown vehicle layout: unknown-bus");
  });
});
