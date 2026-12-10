package com.GFinance.backend.service;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SenhaDeExclusaoServiceTest {

    private static class RelogioManual extends Clock {
        Instant agora = Instant.parse("2026-12-02T12:00:00Z");
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zona) { return this; }
        @Override public Instant instant() { return agora; }
    }

    @Test
    void semSenhaConfiguradaAExclusaoFicaDesligada() {
        SenhaDeExclusaoService servico = new SenhaDeExclusaoService("", Clock.systemUTC());
        assertThatThrownBy(() -> servico.conferir("qualquer"))
                .isInstanceOf(ExclusaoIndisponivelException.class);
    }

    @Test
    void cincoErrosSeguidosBloqueiamAteOTempoPassar() {
        RelogioManual relogio = new RelogioManual();
        SenhaDeExclusaoService servico = new SenhaDeExclusaoService("certa", relogio);

        for (int i = 1; i < SenhaDeExclusaoService.LIMITE_DE_ERROS; i++) {
            assertThatThrownBy(() -> servico.conferir("errada")).isInstanceOf(SenhaDeExclusaoInvalidaException.class);
        }
        assertThatThrownBy(() -> servico.conferir("errada")).isInstanceOf(ExclusaoIndisponivelException.class);
        // Bloqueada: nem a senha certa passa.
        assertThatThrownBy(() -> servico.conferir("certa")).isInstanceOf(ExclusaoIndisponivelException.class);

        relogio.agora = relogio.agora.plus(SenhaDeExclusaoService.BLOQUEIO).plusSeconds(1);
        assertThatCode(() -> servico.conferir("certa")).doesNotThrowAnyException();
    }
}
