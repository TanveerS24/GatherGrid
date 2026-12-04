import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose, { Schema } from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

/**
 * Load environment variables from root .env or server/.env without overriding
 * explicitly provided environment variables (such as MONGODB_URI="..." on CLI).
 */
export function loadEnvFiles() {
  dotenv.config({ path: path.join(rootDir, '.env'), quiet: true });
  dotenv.config({ path: path.join(rootDir, 'server', '.env'), quiet: true });
}

/**
 * Parse a MongoDB URI and return sanitized host + database name (never password).
 */
export function parseSafeMongoTarget(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required. Set it in the environment or .env file.');
  }
  const parsed = new URL(uri);
  const dbName = parsed.pathname.replace(/^\//, '') || '(default: test)';
  return {
    host: parsed.hostname,
    port: parsed.port || undefined,
    dbName,
    isLocal: parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1',
  };
}

// ── Mongoose Models (mirroring server/src/modules/*/*.model.ts) ──────────────

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['participant', 'organizer', 'admin'], default: 'participant' },
    isVerified: { type: Boolean, default: false },
    avatarUrl: { type: String },
    bio: { type: String },
    organizationName: { type: String },
    interests: { type: [String], default: [] },
    homeLocation: {
      name: { type: String },
      lat: { type: Number },
      lng: { type: Number },
    },
    defaultRadiusKm: { type: Number, default: 25 },
  },
  { timestamps: true },
);

const activitySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    categorySlug: { type: String, required: true, index: true },
    categoryLabel: { type: String, required: true },
    categoryEmoji: { type: String, default: '🌟' },
    shortDescription: { type: String, required: true },
    fullDescription: { type: String, default: '' },
    format: { type: String, enum: ['in_person', 'online'], default: 'in_person' },
    locationName: { type: String, required: true },
    address: { type: String },
    onlinePlatform: { type: String },
    lat: { type: Number },
    lng: { type: Number },
    startDateTime: { type: String, required: true, index: true },
    endDateTime: { type: String, required: true },
    timezone: { type: String, default: 'America/Los_Angeles' },
    capacity: { type: Number, default: 20 },
    registeredCount: { type: Number, default: 0 },
    waitlistCount: { type: Number, default: 0 },
    joinMode: { type: String, enum: ['instant', 'approval'], default: 'instant' },
    waitlistEnabled: { type: Boolean, default: true },
    isTeamEvent: { type: Boolean, default: false },
    costInfo: { type: String, default: 'Free' },
    bannerUrl: { type: String, default: '' },
    tags: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['draft', 'published', 'cancelled', 'postponed', 'completed'],
      default: 'published',
      index: true,
    },
    organizerId: { type: String, required: true, index: true },
    organizerName: { type: String, required: true },
    organizerBadge: { type: String, default: 'bronze' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: true },
);
activitySchema.index({ lat: 1, lng: 1 });

const teamMemberSchema = new Schema(
  {
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    role: { type: String },
    avatarUrl: { type: String },
  },
  { _id: false },
);

const teamSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    activityId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    leaderId: { type: String, required: true },
    leaderName: { type: String, required: true },
    members: { type: [teamMemberSchema], default: [] },
    maxMembers: { type: Number, default: 4 },
    lookingFor: { type: [String], default: [] },
    joinCode: { type: String },
  },
  { timestamps: true },
);

const registrationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    activityId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    userEmail: { type: String },
    userAvatarUrl: { type: String },
    status: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'rejected',
        'waitlisted',
        'offered',
        'expired',
        'cancelled',
        'attended',
        'no_show',
      ],
      default: 'confirmed',
      index: true,
    },
    waitlistPosition: { type: Number },
    appliedAt: { type: String, default: () => new Date().toISOString() },
    confirmedAt: { type: String },
    teamId: { type: String },
    teamName: { type: String },
  },
  { timestamps: true },
);
registrationSchema.index({ activityId: 1, userId: 1 }, { unique: true });

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const ActivityModel = mongoose.models.Activity || mongoose.model('Activity', activitySchema);
export const TeamModel = mongoose.models.Team || mongoose.model('Team', teamSchema);
export const RegistrationModel =
  mongoose.models.Registration || mongoose.model('Registration', registrationSchema);

export const ALL_MODELS = [
  { name: 'User', model: UserModel },
  { name: 'Activity', model: ActivityModel },
  { name: 'Team', model: TeamModel },
  { name: 'Registration', model: RegistrationModel },
];
