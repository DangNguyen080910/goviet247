export const TRIP_SORT_OPTIONS: [string,string][];
export const DEFAULT_TRIP_SORT: string;
export function parseTripSort(value?: string): {column:string;direction:string};
export function tripListOrder(query?: {sort?:string}, options?: {cancelHistory?:boolean;allowed?:string[]}): object[];
export function sortTripList<T extends {id:string}>(rows:T[], value?:string):T[];
