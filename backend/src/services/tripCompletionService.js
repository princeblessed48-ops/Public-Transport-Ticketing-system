const Trip = require('../models/Trip');

let interval;
let running = false;

const runTripCompletionJob = async () => {
  if (running) return 0;
  running = true;
  try {
    const result = await Trip.updateMany(
      { status: 'scheduled', arrivalTime: { $lte: new Date() } },
      { $set: { status: 'completed' } }
    );
    return result.modifiedCount;
  } finally {
    running = false;
  }
};

const startTripCompletionJob = () => {
  if (interval) return;
  interval = setInterval(() => {
    runTripCompletionJob().catch(() => console.error('Trip completion job failed'));
  }, 15 * 1000);
  interval.unref?.();
  runTripCompletionJob().catch(() => console.error('Trip completion job failed'));
};

const stopTripCompletionJob = () => {
  clearInterval(interval);
  interval = undefined;
};

module.exports = { runTripCompletionJob, startTripCompletionJob, stopTripCompletionJob };
