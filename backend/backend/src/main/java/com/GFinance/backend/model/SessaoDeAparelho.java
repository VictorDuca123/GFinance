package com.GFinance.backend.model;

import jakarta.persistence.*;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * Sessão de um aparelho (app do iPhone/iPad). Guarda só o hash do token, nunca o token.
 */
@Entity
@Table(name = "app_device_sessions")
public class SessaoDeAparelho {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private Usuario usuario;

    @Column(name = "token_hash", nullable = false, length = 64, updatable = false)
    private String hashDoToken;

    @Column(name = "device_name", nullable = false, length = 80, updatable = false)
    private String nomeDoAparelho;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime criadaEm;

    @Column(name = "last_used_at", nullable = false)
    private LocalDateTime usadaEm;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private LocalDateTime expiraEm;

    @Column(name = "revoked_at")
    private LocalDateTime revogadaEm;

    protected SessaoDeAparelho() {
    }

    public SessaoDeAparelho(Usuario usuario, String hashDoToken, String nomeDoAparelho,
                            LocalDateTime criadaEm, LocalDateTime expiraEm) {
        this.usuario = usuario;
        this.hashDoToken = hashDoToken;
        this.nomeDoAparelho = nomeDoAparelho;
        this.criadaEm = criadaEm;
        this.usadaEm = criadaEm;
        this.expiraEm = expiraEm;
    }

    public boolean estaValida(LocalDateTime agora) {
        return revogadaEm == null && expiraEm.isAfter(agora);
    }

    /** Atualiza o "último uso" no máximo uma vez por intervalo, para não gravar no banco a cada requisição. */
    public void registrarUso(LocalDateTime agora, Duration intervalo) {
        if (usadaEm.plus(intervalo).isBefore(agora)) {
            usadaEm = agora;
        }
    }

    public void revogar(LocalDateTime agora) {
        if (revogadaEm == null) {
            revogadaEm = agora;
        }
    }

    public Long getId() { return id; }
    public Usuario getUsuario() { return usuario; }
    public LocalDateTime getExpiraEm() { return expiraEm; }
}
