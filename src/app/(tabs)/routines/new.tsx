import { useLocalSearchParams } from 'expo-router';

import { RoutineWizard } from '../../../components/routine/RoutineWizard';

export default function NewRoutineScreen() {
  const { plan } = useLocalSearchParams<{ plan?: string }>();
  return <RoutineWizard mode="new" initialPlanId={typeof plan === 'string' ? plan : undefined} />;
}
