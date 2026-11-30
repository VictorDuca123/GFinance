package com.GFinance.backend.service;

import com.GFinance.backend.model.ChaveIdempotencia;
import com.GFinance.backend.repository.ChaveIdempotenciaRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;

@Service
public class IdempotenciaService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final ChaveIdempotenciaRepository repository;

    public IdempotenciaService(ChaveIdempotenciaRepository repository) {
        this.repository = repository;
    }

    public Optional<Long> buscar(String chave, String tipoRegistro) {
        if (chave == null || chave.isBlank()) {
            return Optional.empty();
        }
        if (chave.length() > 64) {
            throw new RegraDeNegocioException("A Idempotency-Key deve ter no máximo 64 caracteres.");
        }
        return repository.findById(chave).map(existente -> {
            if (!existente.getTipoRegistro().equals(tipoRegistro)) {
                throw new RegraDeNegocioException("Esta Idempotency-Key já foi usada em outra operação.");
            }
            return existente.getIdRegistro();
        });
    }

    public void registrar(String chave, String tipoRegistro, Long idRegistro) {
        if (chave == null || chave.isBlank()) {
            return;
        }
        repository.saveAndFlush(new ChaveIdempotencia(chave, tipoRegistro, idRegistro, LocalDateTime.now(FUSO)));
    }
}