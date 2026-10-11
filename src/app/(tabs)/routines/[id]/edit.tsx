import { useLocalSearchParams } from 'expo-router';

import { RoutineWizard } from '../../../../components/routine/RoutineWizard';
import { StateView } from '../../../../components/ui/StateView';

export default function EditRoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id) return <StateView icon="alert-circle-outline" title="Rutina no encontrada" />;
  return <RoutineWizard mode="edit" splitId={id} />;
}
