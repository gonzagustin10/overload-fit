import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

/**
 * Intercepta la salida de la pantalla (botón del header, gesto o botón físico de Android)
 * mientras `dirty` sea true: la frena y deja `visible` en true para mostrar la confirmación.
 * - `keepEditing`: cierra el diálogo y se queda.
 * - `leave`: sale sin volver a preguntar (la acción original, o simplemente volver).
 */
export function useUnsavedChangesGuard(dirty: boolean) {
  const navigation = useNavigation();
  const [visible, setVisible] = useState(false);
  const dirtyRef = useRef(dirty);
  const allowLeave = useRef(false);
  const pendingAction = useRef<Parameters<typeof navigation.dispatch>[0] | null>(null);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  // Header, gesto de iOS/Android y cualquier navegación que quite la pantalla.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (allowLeave.current || !dirtyRef.current) return;
        event.preventDefault();
        pendingAction.current = event.data.action;
        setVisible(true);
      }),
    [navigation],
  );

  // Botón físico de Android: se frena antes de que dispare la navegación.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!dirtyRef.current || allowLeave.current) return false;
        pendingAction.current = null;
        setVisible(true);
        return true;
      });
      return () => subscription.remove();
    }, []),
  );

  const keepEditing = useCallback(() => {
    pendingAction.current = null;
    setVisible(false);
  }, []);

  const leave = useCallback(() => {
    allowLeave.current = true;
    const action = pendingAction.current;
    pendingAction.current = null;
    setVisible(false);
    if (action) navigation.dispatch(action);
    else navigation.goBack();
  }, [navigation]);

  return { visible, keepEditing, leave };
}
