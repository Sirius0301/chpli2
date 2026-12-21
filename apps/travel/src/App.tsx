import './i18n';
import './styles.css';
import { useEffect, useState } from 'react';
import TravelHome from './components/TravelHome';
import TripDisplay from './components/TripDisplay';
import TripEditor from './components/TripEditor';

export interface TravelAppProps {
  /** When provided (e.g. navigating from the calendar), open this trip directly. */
  initialTripId?: string;
}

type View =
  | { kind: 'list' }
  | { kind: 'display'; tripId: string }
  | { kind: 'editor'; tripId: string };

export default function TravelApp({ initialTripId }: TravelAppProps = {}) {
  const [view, setView] = useState<View>({ kind: 'list' });

  useEffect(() => {
    if (initialTripId) {
      setView({ kind: 'display', tripId: initialTripId });
    }
  }, [initialTripId]);

  if (view.kind === 'display') {
    return (
      <TripDisplay
        tripId={view.tripId}
        onBack={() => setView({ kind: 'list' })}
        onEdit={() => setView({ kind: 'editor', tripId: view.tripId })}
      />
    );
  }
  if (view.kind === 'editor') {
    return (
      <TripEditor
        tripId={view.tripId}
        onBack={() => setView({ kind: 'display', tripId: view.tripId })}
      />
    );
  }
  return (
    <TravelHome
      onOpen={(tripId) => setView({ kind: 'display', tripId })}
      onNewTrip={(tripId) => setView({ kind: 'editor', tripId })}
    />
  );
}
