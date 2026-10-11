import { randomUUID } from 'expo-crypto';

import type { UUID } from '../types/types';

/** UUID v4 generado en el dispositivo (permite crear registros offline). */
export const generateId = (): UUID => randomUUID();
