import { describe, expect, it } from "vitest";
import { expandVehicleLayout, vehicleTypeOptions } from "./vehicleLayouts";

describe("vehicle layouts", () => {
  it.each([
    ["sienna", 6, 1],
    ["sharon-12", 11, 1],
    ["sharon-16", 12, 2],
    ["hiace-18", 17, 1],
    ["coaster-30", 29, 1],
    ["marcopolo-45", 45, 1],
    ["marcopolo-59", 58, 1],
    ["luxury-2x1", 29, 1],
    ["peugeot-7", 6, 1],
  ])("expands %s to the configured passenger capacity", (type, passengerCapacity, driverCount) => {
    const layout = expandVehicleLayout(type);

    expect(layout.passengerCapacity).toBe(passengerCapacity);
    expect(layout.totalCapacity).toBe(passengerCapacity + driverCount);
    expect(layout.seats).toHaveLength(passengerCapacity);
    expect(layout.rows.every((row) => row.length === layout.columns)).toBe(true);
  });

  it("provides an option for each shared vehicle definition", () => {
    expect(vehicleTypeOptions.map((option) => option.value)).toEqual([
      "sienna",
      "sharon-12",
      "sharon-16",
      "hiace-18",
      "coaster-30",
      "marcopolo-45",
      "marcopolo-59",
      "luxury-2x1",
      "peugeot-7",
    ]);
  });

  it("keeps the custom Sharon combined seat as one passenger seat", () => {
    const layout = expandVehicleLayout("sharon-16");

    expect(layout.seats.find((seat) => seat.number === "3-4")).toMatchObject({
      type: "combined",
      row: 1,
      column: 3,
    });
    expect(layout.seats.some((seat) => seat.number === "8")).toBe(false);
  });
});
