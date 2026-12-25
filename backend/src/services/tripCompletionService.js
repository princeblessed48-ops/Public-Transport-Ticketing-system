const Trip = require('../models/Trip');
const Ticket = require('../models/Ticket');
const { getBoardingWindowMinutes } = require('./legalConfig');

let interval;
let running = false;

const runTripCompletionJob = async () => {
  if (running) return 0;
  running = true;
  try {
    const now = new Date();
    const result = await Trip.updateMany(
      { status: 'scheduled', arrivalTime: { $lte: now } },
      { $set: { status: 'completed' } }
    );

    const boardingCutoff = new Date(now.getTime() - getBoardingWindowMinutes().after * 60000);
    const missedTripIds = await Trip.find({
      status: { $in: ['scheduled', 'completed'] },
      departureTime: { $lt: boardingCutoff }
    }).distinct('_id');
    if (missedTripIds.length) {
      await Ticket.updateMany(
        { trip: { $in: missedTripIds }, status: 'active', paymentStatus: 'paid' },
        { $set: { status: 'expired' } }
      );
    }

    const arrivedTripIds = await Trip.find({
      status: { $in: ['scheduled', 'completed'] },
      arrivalTime: { $lte: now }
    }).distinct('_id');
    if (arrivedTripIds.length) {
      await Ticket.updateMany(
        { trip: { $in: arrivedTripIds }, status: 'boarded' },
        { $set: { status: 'used', usedAt: now } }
      );
    }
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
