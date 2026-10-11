import { StateView } from '../../../components/ui/StateView';

/** Placeholder del asistente de 2 pasos (se implementa en la próxima iteración). */
export default function NewRoutineScreen() {
  return (
    <StateView
      icon="construct-outline"
      title="Asistente en construcción"
      message="Acá vas a elegir la estructura del split (Paso 1) y asignar ejercicios a cada día (Paso 2)."
    />
  );
}
