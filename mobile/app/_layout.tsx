import {
  Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
// Só os dois pesos usados (importar pela raiz do pacote levaria os 7 pesos para o site).
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { Philosopher_700Bold } from '@expo-google-fonts/philosopher';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALTURA_DA_BARRA, BarraDeAbas } from '../src/components/BarraDeAbas';
import { IdentificacaoProvider } from '../src/components/IdentificacaoProvider';
import { SessaoProvider } from '../src/components/SessaoProvider';
import { colors } from '../src/constants/theme';
import { cor } from '../src/theme/opcaoC';

// Segura a tela de abertura até as fontes carregarem, para o texto não "pular" de fonte.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [carregadas, erro] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Philosopher_700Bold,
    BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold,
  });
  const insets = useSafeAreaInsets();
  // As quatro telas com a barra de abas reservam o espaço dela embaixo (a barra fica por cima).
  const comBarra = { contentStyle: { backgroundColor: colors.forest, paddingBottom: ALTURA_DA_BARRA + insets.bottom } };
  // Se a fonte falhar, o app abre mesmo assim com a fonte do sistema (melhor que travar na abertura).
  const pronto = carregadas || !!erro;

  useEffect(() => {
    if (pronto) SplashScreen.hideAsync();
  }, [pronto]);

  if (!pronto) return null;

  return (
    // Login (sessão por cookie) por fora de tudo: sem sessão, a tela de login cobre o app.
    <SessaoProvider>
    <IdentificacaoProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          // Cada tela desenha o próprio topo (voltar + título), como no canvas.
          headerShown: false,
          // Fundo musgo por trás das telas: na troca de tela nada pisca em branco.
          contentStyle: { backgroundColor: colors.forest },
        }}
      >
        {/*
          Telas abertas pela transição em círculo da tela inicial: sem animação do sistema (no Android não dá
          para escolher a duração do fade). O fade de 200 ms é feito pelo app (EntradaPorCirculo).
        */}
        <Stack.Screen name="index" options={{ contentStyle: { ...comBarra.contentStyle, backgroundColor: cor.fundo } }} />
        <Stack.Screen name="clientes/index" options={{ animation: 'none', ...comBarra }} />
        <Stack.Screen name="relatorios/index" options={{ animation: 'none', ...comBarra }} />
        <Stack.Screen name="fornecedores/index" options={{ animation: 'none' }} />
        <Stack.Screen name="historico/index" options={{ animation: 'none', ...comBarra }} />
        <Stack.Screen name="recebimentos/novo" options={{ animation: 'none' }} />
        <Stack.Screen name="saidas/novo" options={{ animation: 'none' }} />
      </Stack>
      {/* Barra de abas (novo visual): só aparece em Início, Clientes, Relatórios e Histórico. */}
      <BarraDeAbas />
    </IdentificacaoProvider>
    </SessaoProvider>
  );
}
