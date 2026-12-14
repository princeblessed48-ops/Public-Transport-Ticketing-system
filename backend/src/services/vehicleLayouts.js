const layouts = require('../../../shared/vehicleLayouts.json');

const expandVehicleLayout = (vehicleType) => {
  const definition = layouts[vehicleType];
  if (!definition) return null;

  let seatNumber = 0;
  const rows = definition.rows.flatMap((row) => {
    if (Array.isArray(row)) return [row];
    return Array.from({ length: row.repeat }, () => row.pattern);
  }).map((row, rowIndex) => row.map((cell, columnIndex) => {
    if (typeof cell === 'string' && cell.startsWith('driver')) return cell;
    if (cell === 'seat' || cell === 'fold') {
      seatNumber += 1;
      return {
        number: String(seatNumber),
        type: cell === 'fold' ? 'fold-down' : 'passenger',
        row: rowIndex + 1,
        column: columnIndex + 1
      };
    }
    if (cell && !['aisle', 'driver'].includes(cell)) {
      return {
        number: cell,
        type: definition.wideSeats?.includes(cell)
          ? 'combined'
          : definition.foldDownSeats?.includes(cell) ? 'fold-down' : 'passenger',
        row: rowIndex + 1,
        column: columnIndex + 1
      };
    }
    return cell;
  }));
  const seats = rows.flat().filter((cell) => cell && typeof cell === 'object');

  return {
    ...definition,
    rows,
    seats,
    passengerCapacity: seats.length,
    totalCapacity: seats.length + rows.flat().filter((cell) => typeof cell === 'string' && cell.startsWith('driver')).length
  };
};

const isValidVehicleSeat = (vehicleType, seatNumber) => {
  const layout = expandVehicleLayout(vehicleType);
  return Boolean(layout && layout.seats.some((seat) => seat.number === seatNumber));
};

module.exports = {
  layouts,
  expandVehicleLayout,
  isValidVehicleSeat
};
