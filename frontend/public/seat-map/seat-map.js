const AISLE = "aisle";
const DRIVER = "driver";
const FOLD_DOWN = "fold-down";
const SEAT = "seat";

const createRow = (leftSeats = 0, rightSeats = 0, { driver = false, foldDown = 0, extraSeats = 0 } = {}) => {
  const cells = Array(6).fill(null);
  if (driver) cells[0] = DRIVER;

  const leftColumns = leftSeats === 1 ? [driver ? 2 : 1] : leftSeats === 2 ? [1, 2] : [];
  const rightColumns = rightSeats === 1 ? [5] : rightSeats === 2 ? [4, 5] : [];
  leftColumns.forEach((column) => { cells[column - 1] = SEAT; });
  rightColumns.forEach((column) => { cells[column - 1] = SEAT; });

  if (foldDown > 0) {
    const candidates = [2, 4, 1, 5];
    let remaining = foldDown;
    for (const column of candidates) {
      if (remaining && !cells[column - 1]) {
        cells[column - 1] = FOLD_DOWN;
        remaining -= 1;
      }
    }
    if (remaining) throw new Error("Fold-down seats exceed the available layout positions.");
  }
  if (extraSeats > 1 || (extraSeats && cells[5])) {
    throw new Error("Extra seats exceed the available layout positions.");
  }
  if (extraSeats) cells[5] = SEAT;

  cells[2] = AISLE;
  return cells;
};

const repeatRows = (count, left, right, options) =>
  Array.from({ length: count }, () => createRow(left, right, options));

const vehicleLayouts = {
  sienna: {
    label: "Toyota Sienna — 7 seats including driver",
    door: "right",
    rows: [
      createRow(0, 1, { driver: true }),
      createRow(1, 1),
      createRow(1, 2),
    ],
  },
  "sharon-12": {
    label: "Sharon minibus — 12 seats including driver",
    door: "right",
    rows: [
      createRow(1, 1, { driver: true }),
      ...repeatRows(3, 2, 1),
    ],
  },
  "sharon-16": {
    label: "Sharon minibus — 16 seats including driver",
    door: "right",
    rows: [
      createRow(1, 2, { driver: true }),
      ...repeatRows(4, 2, 1),
    ],
  },
  "hiace-18": {
    label: "HiAce / Hummer minibus — 18 seats including driver",
    door: "right",
    rows: [
      createRow(0, 1, { driver: true }),
      createRow(2, 1, { foldDown: 1 }),
      createRow(2, 1),
      ...repeatRows(3, 2, 1),
    ],
  },
  "coaster-30": {
    label: "Toyota Coaster — approximately 30 seats",
    door: "right",
    rows: [
      createRow(0, 1, { driver: true }),
      ...repeatRows(7, 2, 2),
    ],
  },
  "marcopolo-45": {
    label: "Marcopolo coach — approximately 45 seats",
    door: "right",
    toilet: true,
    luggage: true,
    rows: [
      createRow(0, 0, { driver: true }),
      createRow(1, 2),
      ...repeatRows(9, 2, 2),
      createRow(2, 2, { extraSeats: 1 }),
    ],
  },
  "marcopolo-59": {
    label: "Marcopolo coach — approximately 59 seats",
    door: "right",
    toilet: true,
    luggage: true,
    rows: [
      createRow(0, 0, { driver: true }),
      createRow(0, 1),
      ...repeatRows(13, 2, 2),
      createRow(2, 2, { extraSeats: 1 }),
    ],
  },
  "luxury-2x1": {
    label: "Luxury coach — 2+1, approximately 30 seats",
    door: "right",
    rows: [
      createRow(0, 0, { driver: true }),
      createRow(0, 2),
      ...repeatRows(9, 2, 1),
    ],
  },
  "peugeot-7": {
    label: "Peugeot 504 / 505 — 7 seats including driver",
    door: "right",
    rows: [
      createRow(0, 1, { driver: true }),
      createRow(1, 2),
      createRow(1, 1),
    ],
  },
};

const positionForColumn = (column) => {
  if (column === 1 || column === 5 || column === 6) return "window";
  if (column === 2 || column === 4) return "aisle";
  return "middle";
};

const addGridItem = (grid, className, label, row, column) => {
  const item = document.createElement("span");
  item.className = className;
  item.textContent = label;
  item.style.gridRow = String(row);
  item.style.gridColumn = String(column);
  item.setAttribute("aria-label", label);
  grid.append(item);
};

const announceSelection = (grid, selectedSeats) => {
  grid.dispatchEvent(new CustomEvent("seatschange", {
    bubbles: true,
    detail: { seatNumbers: [...selectedSeats] },
  }));
};

export function renderSeatMap(vehicleType, bookedSeats = [], options = {}) {
  const grid = document.querySelector("[data-seat-map]");
  if (!grid) throw new Error("Seat map container [data-seat-map] was not found.");
  const layout = vehicleLayouts[vehicleType];
  if (!layout) throw new Error(`Unknown vehicle layout: ${vehicleType}`);

  const settings = typeof options === "number" ? { maxSeats: options } : options;
  const maxSeats = Number.isInteger(settings.maxSeats) && settings.maxSeats > 0 ? settings.maxSeats : 1;
  const booked = new Set(bookedSeats);
  const held = new Set(settings.heldSeats || []);
  const reserved = new Set(settings.reservedSeats || []);
  const disabled = new Set(settings.disabledSeats || []);
  const selectedSeats = new Set();
  let seatNumber = 0;
  const updateSelectableSeats = () => {
    grid.querySelectorAll('button[data-seat-number]').forEach((seat) => {
      if (seat.dataset.state === "available") {
        seat.disabled = selectedSeats.size >= maxSeats;
      } else if (seat.dataset.state === "selected") {
        seat.disabled = false;
      }
    });
  };

  grid.replaceChildren();
  grid.className = `seat-map__grid bus--${vehicleType}`;
  grid.style.setProperty("--seat-rows", layout.rows.length);
  grid.setAttribute("aria-label", layout.label);

  layout.rows.forEach((cells, rowIndex) => {
    const row = rowIndex + 1;
    if (rowIndex === 0) addGridItem(grid, "seat-map__front-label", "FRONT", row, 6);
    if (rowIndex === 1) {
      const direction = layout.door === "left" ? "←" : "→";
      addGridItem(grid, "seat-map__door", `DOOR ${direction}`, row, 6);
    }
    if (layout.toilet && rowIndex === 2) addGridItem(grid, "seat-map__toilet", "TOILET", row, 6);
    if (layout.luggage && rowIndex === 3) addGridItem(grid, "seat-map__luggage", "LUGGAGE", row, 6);

    cells.forEach((cell, cellIndex) => {
      const column = cellIndex + 1;
      if (cell === AISLE || !cell) {
        if (column === 3) addGridItem(grid, "seat-map__aisle", "Aisle", row, column);
        return;
      }

      if (cell === DRIVER) {
        const driver = document.createElement("span");
        driver.className = "seat-map__seat seat-map__seat--driver";
        driver.textContent = "DRIVER";
        driver.setAttribute("aria-label", "Driver seat, unavailable");
        driver.setAttribute("aria-disabled", "true");
        driver.style.gridRow = String(row);
        driver.style.gridColumn = String(column);
        grid.append(driver);
        if (column === 1) addGridItem(grid, "seat-map__steering", "Steering wheel", row, 2);
        return;
      }

      seatNumber += 1;
      const number = String(seatNumber);
      const position = positionForColumn(column);
      const state = booked.has(number) ? "booked"
        : held.has(number) ? "held"
          : reserved.has(number) ? "reserved"
            : disabled.has(number) ? "disabled"
              : "available";
      const seat = document.createElement("button");
      seat.type = "button";
      seat.className = `seat-map__seat seat-map__seat--${cell === FOLD_DOWN ? "fold-down" : "passenger"}`;
      seat.dataset.state = state;
      seat.dataset.positionType = position;
      seat.dataset.seatNumber = number;
      seat.textContent = number;
      seat.setAttribute("aria-label", `Seat ${number}, ${position}, ${state}`);
      seat.setAttribute("aria-pressed", "false");
      seat.disabled = ["booked", "held", "reserved", "disabled"].includes(state)
        || (state === "available" && selectedSeats.size >= maxSeats);
      seat.style.gridRow = String(row);
      seat.style.gridColumn = String(column);
      seat.addEventListener("click", () => {
        if (selectedSeats.has(number)) {
          selectedSeats.delete(number);
          seat.dataset.state = "available";
          seat.setAttribute("aria-label", `Seat ${number}, ${position}, available`);
          seat.setAttribute("aria-pressed", "false");
        } else if (selectedSeats.size < maxSeats) {
          selectedSeats.add(number);
          seat.dataset.state = "selected";
          seat.setAttribute("aria-label", `Seat ${number}, ${position}, selected`);
          seat.setAttribute("aria-pressed", "true");
        }
        updateSelectableSeats();
        announceSelection(grid, selectedSeats);
      });
      grid.append(seat);
    });
  });
}

export const supportedVehicleTypes = Object.keys(vehicleLayouts);
