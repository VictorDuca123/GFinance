package com.GFinance.backend.model;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "cliente")
public class Cliente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_cliente")
    private Long id;

    @Column(name = "nome", nullable = false, length = 150)
    private String nome;

    @Column(name = "outras_informacoes", length = 255)
    private String outrasInformacoes;

    @Column(name = "total_a_receber", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAReceber;

    @Column(name = "data_hora_registro", nullable = false, updatable = false)
    private LocalDateTime dataHoraRegistro;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_responsavel", nullable = false)
    private Responsavel responsavel;

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getOutrasInformacoes() { return outrasInformacoes; }
    public void setOutrasInformacoes(String outrasInformacoes) { this.outrasInformacoes = outrasInformacoes; }
    public BigDecimal getTotalAReceber() { return totalAReceber; }
    public void setTotalAReceber(BigDecimal totalAReceber) { this.totalAReceber = totalAReceber; }
    public LocalDateTime getDataHoraRegistro() { return dataHoraRegistro; }
    public void setDataHoraRegistro(LocalDateTime dataHoraRegistro) { this.dataHoraRegistro = dataHoraRegistro; }
    public Responsavel getResponsavel() { return responsavel; }
    public void setResponsavel(Responsavel responsavel) { this.responsavel = responsavel; }
}