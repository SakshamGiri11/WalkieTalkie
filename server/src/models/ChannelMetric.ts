import mongoose, { Schema } from 'mongoose';

/**
 * Lightweight, anonymous channel metadata and call duration metrics.
 * Contains ZERO chat messages, ZERO participant lists, and ZERO PII.
 */
export interface IChannelMetric {
  channelCode: string;
  peakParticipants: number;
  durationSeconds: number;
  startedAt: Date;
  endedAt: Date;
}

const channelMetricSchema = new Schema<IChannelMetric>(
  {
    channelCode: {
      type: String,
      required: true,
      index: true,
      uppercase: true,
      trim: true,
    },
    peakParticipants: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    durationSeconds: {
      type: Number,
      required: true,
      min: 0,
    },
    startedAt: {
      type: Date,
      required: true,
    },
    endedAt: {
      type: Date,
      required: true,
    },
  },
  {
    versionKey: false,
    // Automatically expire old anonymous metrics after 30 days to stay lightweight
    timestamps: false,
  },
);

channelMetricSchema.index({ endedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const ChannelMetric =
  mongoose.models.ChannelMetric ||
  mongoose.model<IChannelMetric>('ChannelMetric', channelMetricSchema);
