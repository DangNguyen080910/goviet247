import { tripRoutePoints } from "../../api/src/shared/tripRoute.js";

type TripNotes = { dispatcherNote?: string | null; dispatcherNoteOriginal?: string | null; note?: string | null };
type NoteAddress = { seq?: number; address?: string | null; addressMasked?: string | null };
type NoteRoute = TripNotes & {
  pickupAddress?: string | null;
  pickupAddressMasked?: string | null;
  direction?: string | null;
  returnTime?: string | null;
  dropoffAddress?: string | null;
  dropoffAddressMasked?: string | null;
  stops?: NoteAddress[] | null;
};

export function driverTripTitle({ carType, direction }: { carType?: string | null; direction?: string | null }) {
  const seats = carType === "CAR_5" ? 5 : carType === "CAR_7" ? 7 : carType === "CAR_16" ? 16 : null;
  return `${seats ? `Xe ${seats} chỗ` : "Xe"} · ${direction === "ROUND_TRIP" ? "Khứ hồi" : "Một chiều"}`;
}

function originalDispatcherNote(trip: NoteRoute) {
  if (trip.dispatcherNoteOriginal !== undefined) return trip.dispatcherNoteOriginal?.trim() || "";
  const note = trip.dispatcherNote?.trim() || "";
  if (!note || !trip.stops?.some(stop => Number(stop.seq) < 0)) return note;

  // Older APIs append the entire itinerary after the real dispatcher note.
  // Remove it only if it exactly matches the itinerary already on the card.
  const route = driverTripRoutePoints(trip).map(point => `${point.label}: ${point.address}`).join("\n");
  if (note === route) return "";
  const suffix = `\n\n${route}`;
  return note.endsWith(suffix) ? note.slice(0, -suffix.length).trim() : note;
}

export function driverTripNotes(trip: NoteRoute) {
  return [
    { kind: "dispatcher", label: "Ghi chú điều hành GoViet247", text: originalDispatcherNote(trip) },
    { kind: "customer", label: "Ghi chú khách", text: trip.note?.trim() || "" },
  ].filter(note => note.text);
}

export function driverTripRoutePoints<T extends NoteRoute>(trip: T, options: { masked?: boolean } = {}) {
  // The API embeds this exact suffix for released Driver apps. Only remove the
  // matching note from display copies; keep stored addresses and API compatibility.
  const note = trip.note || "";
  const suffixes = [...new Set([note, note.trim().slice(0, 500)])]
    .filter(Boolean).map(text => `\n📝 Ghi chú khách: ${text}`);
  const addressOnly = (value?: string | null) => {
    const suffix = suffixes.find(candidate => value?.endsWith(candidate));
    return suffix ? value!.slice(0, -suffix.length) : value;
  };
  return tripRoutePoints({
    ...trip,
    dropoffAddress: addressOnly(trip.dropoffAddress),
    dropoffAddressMasked: addressOnly(trip.dropoffAddressMasked),
    stops: trip.stops?.map(stop => ({
      ...stop,
      address: addressOnly(stop.address),
      addressMasked: addressOnly(stop.addressMasked),
    })),
  }, options);
}
