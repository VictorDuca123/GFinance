package com.GFinance.backend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "chave_idempotencia")
public class ChaveIdempotencia {

    @Id
    @Column(name = "chave", length = 64)
    private String chave;

    @Column(name = "tipo_registro", nullable = false, length = 20)
    private String tipoRegistro;

    @Column(name = "id_registro", nullable = false)
    private Long idRegistro;

    @Column(name = "data_hora", nullable = false)
    private LocalDateTime dataHora;

    protected ChaveIdempotencia() {
    }

    public ChaveIdempotencia(String chave, String tipoRegistro, Long idRegistro, LocalDateTime dataHora) {
        this.chave = chave;
        this.tipoRegistro = tipoRegistro;
        this.idRegistro = idRegistro;
        this.dataHora = dataHora;
    }

    public String getChave() { return chave; }
    public String getTipoRegistro() { return tipoRegistro; }
    public Long getIdRegistro() { return idRegistro; }
}