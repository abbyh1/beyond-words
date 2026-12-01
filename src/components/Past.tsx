import MapsPage from './maps/MapsPage';
import type { Journey, PastView } from '../types';

interface PastProps {
  pastJourneys: Journey[];
  pastView: PastView;
  onSetList: () => void;
  onSetConstellation: () => void;
  onBack: () => void;
  onStartNew: () => void;
}

/** "My Pain Episode Maps": list and constellation views over the same episode store. */
export default function Past(props: PastProps) {
  return <MapsPage {...props} />;
}
