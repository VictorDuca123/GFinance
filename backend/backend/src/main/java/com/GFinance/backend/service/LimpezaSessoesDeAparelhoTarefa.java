package com.GFinance.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class LimpezaSessoesDeAparelhoTarefa {

    private static final Logger log = LoggerFactory.getLogger(LimpezaSessoesDeAparelhoTarefa.class);

    private final SessaoDeAparelhoService service;

    public LimpezaSessoesDeAparelhoTarefa(SessaoDeAparelhoService service) {
        this.service = service;
    }

    @Scheduled(initialDelayString = "${gfinance.sessoes.limpeza-atraso-inicial:PT5M}",
            fixedDelayString = "${gfinance.sessoes.limpeza-intervalo:PT6H}")
    public void apagarSessoesAntigas() {
        int apagadas = service.apagarAntigas();
        if (apagadas > 0) {
            log.info("Limpeza de sessões de aparelho: {} sessão(ões) antiga(s) apagada(s)", apagadas);
        }
    }
}
