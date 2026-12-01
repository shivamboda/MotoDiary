import Dexie from 'dexie';
import type { Table } from 'dexie';

export const AccessoryCategory = {
  PROTECTION: 'PROTECTION',
  COMFORT: 'COMFORT',
  PERFORMANCE: 'PERFORMANCE',
  ELECTRICAL: 'ELECTRICAL',
  LUGGAGE: 'LUGGAGE',
  SERVICE: 'SERVICE',
  OTHER: 'OTHER',
} as const;
export type AccessoryCategory = typeof AccessoryCategory[keyof typeof AccessoryCategory];

export const PhotoAlbum = {
  ALL: 'ALL',
  MODIFICATIONS: 'MODIFICATIONS',
  RIDES: 'RIDES',
  EVENTS: 'EVENTS',
  BEFORE_AND_AFTER: 'BEFORE_AND_AFTER',
} as const;
export type PhotoAlbum = typeof PhotoAlbum[keyof typeof PhotoAlbum];

export const ServiceType = {
  OIL_CHANGE: 'OIL_CHANGE',
  CHAIN_LUBE: 'CHAIN_LUBE',
  TYRE_PRESSURE: 'TYRE_PRESSURE',
  GENERAL_SERVICE: 'GENERAL_SERVICE',
} as const;
export type ServiceType = typeof ServiceType[keyof typeof ServiceType];

export interface Accessory {
  id?: number;
  name: string;
  amount: number;
  category: AccessoryCategory;
  date: number;
  photoUri?: string | null;
}

export interface FuelLog {
  id?: number;
  date: number;
  litres: number;
  totalAmount: number;
  odometerReading: number;
  stationName: string;
  costPerLitre: number;
  efficiency?: number | null;
}

export interface Photo {
  id?: number;
  uri: string; // Base64 data URL
  thumbnailUri?: string; // Downscaled base64 for grid
  exifExtracted?: boolean; // Flag to indicate if EXIF date was backfilled
  type?: 'image' | 'video'; // undefined defaults to 'image' for backwards compat
  album: PhotoAlbum;
  dateTaken: number;
  description?: string;
}

export interface Ride {
  id?: number;
  date: number;
  startKm: number;
  endKm: number;
  distance: number;
  notes: string;
}

export interface ServiceReminder {
  id?: number;
  type: ServiceType;
  intervalKm?: number | null;
  intervalDays?: number | null;
  lastCompletedDate?: number | null;
  lastCompletedKm?: number | null;
  isEnabled: boolean;
}

export interface Bike {
  id?: number;
  make: string;
  model: string;
  nickname?: string;
  year?: number | null; // legacy, replaced by purchaseDate
  color: string; // hex, e.g. #F2F4F7
  purchasePrice?: number | null;
  purchaseDate?: number | null;
  startingOdometer?: number | null; // odometer when the user started logging
  expectedMileage?: number | null; // km/L baseline shown until real data exists
  createdAt: number;
}

export function bikeDisplayName(bike: Bike): string {
  return bike.nickname?.trim() || `${bike.make} ${bike.model}`.trim();
}

/** "Since Mar 2025", or '' if no purchase date. */
export function bikeOwnedSince(bike: Bike): string {
  if (!bike.purchaseDate) return '';
  return `Since ${new Date(bike.purchaseDate).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`;
}

/** Black or white, whichever reads better on top of the given hex color. */
export function contrastingTextColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#1A1F2E' : '#FFFFFF';
}

function readLocalNumber(key: string): number | null {
  try {
    const v = parseFloat(localStorage.getItem(key) || '');
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export class MotoDiaryDB extends Dexie {
  accessories!: Table<Accessory>;
  fuelLogs!: Table<FuelLog>;
  photos!: Table<Photo>;
  rides!: Table<Ride>;
  serviceReminders!: Table<ServiceReminder>;
  bikes!: Table<Bike>;

  constructor() {
    super('SpeedTrackDB'); // storage name predates the Moto Diary rename; never change it (holds users' data)
    this.version(1).stores({
      accessories: '++id, category, date',
      fuelLogs: '++id, date',
      photos: '++id, album, dateTaken',
      rides: '++id, date',
      serviceReminders: '++id, type, isEnabled',
    });
    // v2: bike profile. Only runs for installs that already had a v1 database
    // (i.e. the original Speed 400 build), so their data keeps working without onboarding.
    this.version(2).stores({
      bikes: '++id',
    }).upgrade(async tx => {
      await tx.table('bikes').add({
        make: 'Triumph',
        model: 'Speed 400',
        color: '#F2F4F7',
        purchasePrice: 330000,
        startingOdometer: readLocalNumber('st_initial_odo'),
        expectedMileage: readLocalNumber('st_initial_mileage') ?? 23,
        createdAt: Date.now(),
      } satisfies Bike);
      try {
        // Preserve the behaviour of the original build for these reminders.
        if (!localStorage.getItem('speedtrack_last_chain_lube_km')) {
          localStorage.setItem('speedtrack_last_chain_lube_km', '4000');
        }
        if (!localStorage.getItem('st_key_reminder')) localStorage.setItem('st_key_reminder', 'true');
      } catch { /* ignore */ }
    });
  }
}

export const db = new MotoDiaryDB();
