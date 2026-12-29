import mongoose from 'mongoose';

const queueCounterSchema = new mongoose.Schema(
  {
    counterKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
      default: 100,
    },
  },
  {
    timestamps: true,
  }
);

export const QueueCounter = mongoose.model('QueueCounter', queueCounterSchema, 'queue_counters');
