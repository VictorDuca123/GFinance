package com.GFinance.backend.service;

import com.GFinance.backend.repository.ChaveIdempotenciaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class LimpezaIdempotenciaTarefa {

    private static final Logger log = LoggerFactory.getLogger(LimpezaIdempotenciaTarefa.class);

    private final ChaveIdempotenciaRepository repository;

    public LimpezaIdempotenciaTarefa(ChaveIdempotenciaRepository repository) {
        this.repository = repository;
    }

    @Scheduled(initialDelayString = "${gfinance.idempotencia.limpeza-atraso-inicial:PT1M}",
            fixedDelayString = "${gfinance.idempotencia.limpeza-intervalo:PT1H}")
    public void apagarChavesExpiradas() {
        int apagadas = repository.apagarExpiradas();
        if (apagadas > 0) {
            log.info("Limpeza de idempotência: {} chave(s) expirada(s) apagada(s)", apagadas);
        }
    }
}
