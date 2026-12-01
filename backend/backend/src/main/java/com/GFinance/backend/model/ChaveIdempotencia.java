package com.GFinance.backend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "idempotency_keys")
public class ChaveIdempotencia {

    @EmbeddedId
    private ChaveIdempotenciaId id;

    @Column(name = "request_hash", nullable = false, length = 64)
    private String hashDoPedido;

    @Column(name = "response_status", nullable = false)
    private int statusDaResposta;

    @Column(name = "response_body", nullable = false)
    private String corpoDaResposta;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private LocalDateTime criadoEm;

    protected ChaveIdempotencia() {
    }

    public ChaveIdempotenciaId getId() {
        return id;
    }

    public String getHashDoPedido() {
        return hashDoPedido;
    }

    public int getStatusDaResposta() {
        return statusDaResposta;
    }

    public String getCorpoDaResposta() {
        return corpoDaResposta;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }
}
