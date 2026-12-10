package com.GFinance.backend.service;

import com.GFinance.backend.model.Usuario;
import com.GFinance.backend.repository.SessaoDeAparelhoRepository;
import com.GFinance.backend.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Service
public class AdminInicialService implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminInicialService.class);
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    public static final int TAMANHO_MINIMO_DA_SENHA = 10;

    private final UsuarioRepository repository;
    private final SessaoDeAparelhoRepository sessoesDeAparelho;
    private final PasswordEncoder passwordEncoder;
    private final String adminUsername;
    private final String adminPassword;
    private final boolean redefinir;

    public AdminInicialService(UsuarioRepository repository,
                               SessaoDeAparelhoRepository sessoesDeAparelho,
                               PasswordEncoder passwordEncoder,
                               @Value("${gfinance.admin.username:}") String adminUsername,
                               @Value("${gfinance.admin.password:}") String adminPassword,
                               @Value("${gfinance.admin.redefinir:false}") boolean redefinir) {
        this.repository = repository;
        this.sessoesDeAparelho = sessoesDeAparelho;
        this.passwordEncoder = passwordEncoder;
        this.adminUsername = adminUsername.strip();
        this.adminPassword = adminPassword.strip();
        this.redefinir = redefinir;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        boolean semUsuarios = repository.count() == 0;
        if (!semUsuarios && !redefinir) {
            return;
        }

        if (adminUsername.isBlank() || adminPassword.isBlank()) {
            throw new IllegalStateException("Defina as variáveis de ambiente ADMIN_USERNAME e ADMIN_PASSWORD "
                    + "para criar ou redefinir o administrador.");
        }
        if (adminUsername.length() > 50) {
            throw new IllegalStateException("ADMIN_USERNAME deve ter no máximo 50 caracteres.");
        }
        if (adminPassword.length() < TAMANHO_MINIMO_DA_SENHA) {
            throw new IllegalStateException("ADMIN_PASSWORD deve ter pelo menos "
                    + TAMANHO_MINIMO_DA_SENHA + " caracteres.");
        }

        String hash = passwordEncoder.encode(adminPassword);
        Usuario existente = repository.findByUsername(adminUsername).orElse(null);
        if (existente != null) {
            existente.redefinirSenha(hash);
            repository.save(existente);
            // Senha nova: todos os aparelhos precisam entrar de novo (um aparelho perdido para de funcionar).
            if (existente.getId() != null) {
                sessoesDeAparelho.revogarTodasDoUsuario(existente.getId(), LocalDateTime.now(FUSO));
            }
            log.warn("Senha do administrador id={} redefinida por ADMIN_RESET. Remova a variável no painel.",
                    existente.getId());
            return;
        }
        repository.save(new Usuario(adminUsername, hash, LocalDateTime.now(FUSO)));
        log.info("Administrador inicial criado.");
    }
}