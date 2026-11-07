import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_900Black,
} from '@expo-google-fonts/inter';
import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';

const appFonts = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_900Black,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
};

/** Carga Inter y JetBrains Mono. `ready` es true también si falla (se cae a la fuente del sistema). */
export function useAppFonts(): { ready: boolean } {
  const [loaded, error] = useFonts(appFonts);
  return { ready: loaded || error != null };
}
