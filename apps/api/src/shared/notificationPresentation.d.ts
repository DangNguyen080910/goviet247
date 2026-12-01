export function sortNotifications<T extends { id: string; isPinned?: boolean; pinOrder?: number; createdAt?: string | Date | null }>(items: T[]): T[];
