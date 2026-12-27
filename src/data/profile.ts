/**
 * Centralized, data-driven driver profile for the 3D Pit Garage nameplate, door graphics,
 * and UI labels. Falls back gracefully if any field is empty.
 */
export interface DriverProfile {
  firstName: string
  lastName: string
  fullName: string
  initial: string
  number: string
  team: string
  bay: string
  countryCode: string
  /** Optional small country flag chip beside the header nameplate (default OFF) */
  showCountryFlag: boolean
}

export const DRIVER_PROFILE: DriverProfile = {
  firstName: 'Nigel',
  lastName: 'Fernandes',
  fullName: 'Nigel Fernandes',
  initial: 'N.',
  number: '19',
  team: 'NF RACING',
  bay: 'BAY 01',
  countryCode: 'IN',
  showCountryFlag: false,
}

export function getDriverProfile(): DriverProfile {
  const first = DRIVER_PROFILE.firstName.trim() || 'Driver'
  const last = DRIVER_PROFILE.lastName.trim() || first
  const full = DRIVER_PROFILE.fullName.trim() || `${first} ${last}`.trim()
  return {
    ...DRIVER_PROFILE,
    firstName: first,
    lastName: last,
    fullName: full,
    initial: DRIVER_PROFILE.initial.trim() || `${first.charAt(0).toUpperCase()}.`,
    number: DRIVER_PROFILE.number.trim() || '19',
    team: DRIVER_PROFILE.team.trim() || 'RACING',
    bay: DRIVER_PROFILE.bay.trim() || 'BAY 01',
  }
}
