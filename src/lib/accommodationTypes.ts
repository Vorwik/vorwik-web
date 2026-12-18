import { API_BASE_URL } from "@/lib/api";
import { ROOM_STATUSES, type RoomStatus } from "@/lib/roomStatus";

export type AccommodationCategory =
  | "standard_room"
  | "dormitory_hall"
  | "dormitory_bed"
  | "villa";

export type OperationalStatus = RoomStatus;

export type OccupancyStatus =
  | "Occupied"
  | "Reserved"
  | "Available"
  | "Maintenance"
  | "Blocked"
  | "Out of Order";

export type HousekeepingStatus =
  | "Inspected"
  | "Clean"
  | "Cleaning"
  | "Dirty"
  | "Maintenance";

export interface FacilityItem {
  id: string;
  code: string;
  name: string;
  category: string;
  icon: string;
  isSystemPreset?: boolean;
  source?: "inherited" | "unit_override";
}

export interface PhotoItem {
  id: string;
  roomTypeId?: string | null;
  roomId?: string | null;
  storageBackend?: string;
  url: string;
  caption: string;
  mimeType?: string;
  sizeBytes?: number;
  sortOrder?: number;
  isPrimary: boolean;
  inherited?: boolean;
}

export interface RoomTypeItem {
  id: string;
  code: string;
  name: string;
  category?: AccommodationCategory;
  description: string;
  baseRate: number;
  minRateFloor?: number;
  maxRateCeiling?: number;
  maxAdults: number;
  maxChildren: number;
  totalCapacity?: number;
  bedroomCount?: number;
  bedConfig: string;
  sizeSqm: number;
  amenities: string[];
  facilities?: FacilityItem[];
  facilityIds?: string[];
  primaryPhotoUrl?: string;
  photos?: PhotoItem[];
  roomCount: number;
}

export interface LiveAccommodation {
  uuid?: string;
  propertyId?: string;
  roomTypeId?: string | null;
  id: string;
  number: string;
  unitName?: string;
  type: string;
  category?: AccommodationCategory;
  parentUnitId?: string | null;
  parentHallKey?: string | null;
  parentHallNumber?: string | null;
  parentHallName?: string | null;
  parentHallOperationalStatus?: OperationalStatus | null;
  description?: string;
  floor: number;
  locationLabel?: string;
  details: string;
  occupancy: OccupancyStatus;
  housekeeping: HousekeepingStatus;
  operationalStatus?: OperationalStatus;
  occupantOrNote: string;
  currentReservation?: { id: string; guest: string; dates: string } | null;
  baseRate?: number;
  baseRateOverride?: number | null;
  maxAdults?: number;
  maxChildren?: number;
  totalCapacity?: number;
  bedroomCount?: number;
  bedConfig?: string;
  bedCount?: number | null;
  availableBedCount?: number | null;
  hallStatusSummary?: Partial<Record<RoomStatus, number>> | null;
  facilities?: string[];
  facilityIds?: string[];
  unitFacilityOverrides?: {
    includeFacilityIds: string[];
    excludeFacilityIds: string[];
  };
  primaryPhotoUrl?: string;
  photos?: PhotoItem[];
}

export interface DormitoryBedItem {
  uuid: string;
  id: string;
  number: string;
  unitName: string;
  bedType: string;
  capacity: number;
  occupancy: string;
  housekeeping: string;
  operationalStatus: OperationalStatus;
  parentHallOperationalStatus?: OperationalStatus | null;
  occupantOrNote: string;
  roomTypeId: string | null;
  roomType: string;
  baseRate: number;
  baseRateOverride: number | null;
  activeReservationCount: number;
}

export interface AccommodationSummary {
  totalStandardRooms: number;
  totalDormitoryHalls: number;
  totalDormitoryBeds: number;
  totalVillas: number;
  availableUnits: number;
  occupiedUnits: number;
  maintenanceOrOooUnits: number;
  totalUnits: number;
}

export type RoomBlockType = "MAINTENANCE" | "OWNER" | "OOO" | "ICAL";

export interface RoomBlockItem {
  id: string;
  roomId?: string | null;
  roomNumber: string;
  unitName: string;
  roomType: string;
  category?: string;
  blockType: RoomBlockType;
  blockLabel: string;
  startDate: string;
  endDate: string;
  nights: number;
  reason: string;
  maintenanceTicketId?: string | null;
  isActive: boolean;
  lifecycle: "Active Now" | "Scheduled" | "Completed" | "Released";
  createdByEmail?: string;
  createdByName?: string;
  createdAt?: string | null;
  releasedAt?: string | null;
  releasedByEmail?: string;
  releaseReason?: string;
}

export interface RoomBlocksResponse {
  propertyId: string;
  summary: {
    activeTotal: number;
    maintenanceCount: number;
    ownerUseCount: number;
    coveringTodayCount: number;
    scheduledFutureCount: number;
  };
  blocks: RoomBlockItem[];
}

export const CATEGORY_LABELS: Record<AccommodationCategory, string> = {
  standard_room: "Standard Room",
  dormitory_hall: "Dormitory Hall",
  dormitory_bed: "Dormitory Bed",
  villa: "Villa",
};

export const OPERATIONAL_STATUS_OPTIONS: RoomStatus[] = [...ROOM_STATUSES];

export function resolveMediaUrl(rawUrl?: string | null): string {
  const u = (rawUrl || "").trim();
  if (!u) return "";
  if (u.startsWith("http://") || u.startsWith("https://") || u.startsWith("data:")) {
    return u;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return `${origin}${u.startsWith("/") ? u : `/${u}`}`;
}
