package com.GFinance.backend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "app_users")
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @Column(name = "username", nullable = false, length = 50)
    private String username;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String senhaHash;

    @Column(name = "active", nullable = false)
    private boolean ativo;

    @Column(name = "failed_attempts", nullable = false)
    private int tentativasErradas;

    @Column(name = "locked_until")
    private LocalDateTime bloqueadoAte;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    protected Usuario() {
    }

    public Usuario(String username, String senhaHash, LocalDateTime criadoEm) {
        this.username = username;
        this.senhaHash = senhaHash;
        this.ativo = true;
        this.tentativasErradas = 0;
        this.criadoEm = criadoEm;
    }

    public boolean estaBloqueado(LocalDateTime agora) {
        return bloqueadoAte != null && bloqueadoAte.isAfter(agora);
    }

    public boolean registrarErro(LocalDateTime agora, int limite, int minutosDeBloqueio) {
        tentativasErradas++;
        if (tentativasErradas >= limite) {
            bloqueadoAte = agora.plusMinutes(minutosDeBloqueio);
            tentativasErradas = 0;
            return true;
        }
        return false;
    }

    public void redefinirSenha(String novoHash) {
        senhaHash = novoHash;
        ativo = true;
        registrarAcerto();
    }

    public void registrarAcerto() {
        tentativasErradas = 0;
        bloqueadoAte = null;
    }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public String getSenhaHash() { return senhaHash; }
    public boolean isAtivo() { return ativo; }
}