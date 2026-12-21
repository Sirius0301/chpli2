import type { Prisma, Transport, Trip } from '@prisma/client';
import {
  transportSyncKey,
  type TransportEventPayload,
  type TransportEventType,
} from '@chpli2/shared';

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

export function transportEventTitle(
  transport: Transport,
  originName?: string,
  destinationName?: string,
): string {
  const mode = transport.mode;
  const code = transport.code ? ` ${transport.code}` : '';
  if (originName && destinationName) {
    return `${mode}${code}: ${originName} -> ${destinationName}`;
  }
  return `${mode}${code}`;
}

export async function writeTransportOutbox(
  tx: Prisma.TransactionClient,
  type: TransportEventType,
  input: {
    trip: Pick<Trip, 'id' | 'userId'>;
    transport: Transport;
    originName?: string;
    destinationName?: string;
  },
): Promise<void> {
  const { trip, transport, originName, destinationName } = input;
  const payload: TransportEventPayload = {
    transportId: transport.id,
    tripId: trip.id,
    userId: trip.userId,
    title: transportEventTitle(transport, originName, destinationName),
    startsAt: iso(transport.plannedDepartureAt),
    endsAt: iso(transport.plannedArrivalAt),
    timezone: transport.originTimezone ?? 'UTC',
    syncKey: transportSyncKey(transport.id),
  };
  await tx.outboxEvent.create({
    data: { type, payload: JSON.stringify(payload) },
  });
}
