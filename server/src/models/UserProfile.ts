import mongoose, { Schema } from 'mongoose';

/**
 * Optional lightweight user display profile (e.g., preferred display name & accent color).
 * Not required to join or start a WalkieTalkie channel.
 */
export interface IUserProfile {
  clientId: string;
  displayName: string;
  preferredAudioOnly: boolean;
  updatedAt: Date;
}

const userProfileSchema = new Schema<IUserProfile>(
  {
    clientId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 64,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 32,
    },
    preferredAudioOnly: {
      type: Boolean,
      default: false,
    },
  },
  {
    versionKey: false,
    timestamps: { createdAt: false, updatedAt: true },
  },
);

export const UserProfile =
  mongoose.models.UserProfile ||
  mongoose.model<IUserProfile>('UserProfile', userProfileSchema);
