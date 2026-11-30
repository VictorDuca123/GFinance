package com.GFinance.backend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "historico")
public class Historico {

    @Id
    @Column(name = "id_historico")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_responsavel", nullable = false)
    private Responsavel responsavel;

    @Column(name = "acao", nullable = false)
    private String acao;

    @Column(name = "tipo_registro", nullable = false)
    private String tipoRegistro;

    @Column(name = "id_registro", nullable = false)
    private Long idRegistro;

    @Column(name = "data_hora", nullable = false)
    private LocalDateTime dataHora;

    public Long getId() { return id; }
    public Responsavel getResponsavel() { return responsavel; }
    public String getAcao() { return acao; }
    public String getTipoRegistro() { return tipoRegistro; }
    public Long getIdRegistro() { return idRegistro; }
    public LocalDateTime getDataHora() { return dataHora; }
}