import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const ativo = Platform.OS === 'ios' || Platform.OS === 'android';

export const vibrar = {
  leve: () => { if (ativo) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); },
  selecao: () => { if (ativo) Haptics.selectionAsync().catch(() => {}); },
  sucesso: () => { if (ativo) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); },
  erro: () => { if (ativo) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}); },
};
