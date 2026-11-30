import {
  Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { Philosopher_700Bold } from '@expo-google-fonts/philosopher';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { IdentificacaoProvider } from '../src/components/IdentificacaoProvider';
import { SessaoProvider } from '../src/components/SessaoProvider';
import { colors } from '../src/constants/theme';

// Segura a tela de abertura até as fontes carregarem, para o texto não "pular" de fonte.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [carregadas, erro] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Philosopher_700Bold,
  });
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
          Telas abertas pela transição em círculo da tela inicial: entram e saem com fade, por cima do
          degradê. (No Android, a duração do fade é a do sistema; "Remover animações" faz a troca direta.)
        */}
        <Stack.Screen name="clientes/index" options={{ animation: 'fade' }} />
        <Stack.Screen name="relatorios/index" options={{ animation: 'fade' }} />
        <Stack.Screen name="fornecedores/index" options={{ animation: 'fade' }} />
        <Stack.Screen name="historico/index" options={{ animation: 'fade' }} />
        <Stack.Screen name="recebimentos/novo" options={{ animation: 'fade' }} />
        <Stack.Screen name="saidas/novo" options={{ animation: 'fade' }} />
      </Stack>
    </IdentificacaoProvider>
    </SessaoProvider>
  );
}
