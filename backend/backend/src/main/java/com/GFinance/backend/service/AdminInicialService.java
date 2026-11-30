package com.GFinance.backend.service;

import com.GFinance.backend.model.Usuario;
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

/** Roda uma vez quando o sistema liga. Se não existe nenhum usuário, cria o admin. */
@Service
public class AdminInicialService implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminInicialService.class);
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    public static final int TAMANHO_MINIMO_DA_SENHA = 10;

    private final UsuarioRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final String adminUsername;
    private final String adminPassword;

    public AdminInicialService(UsuarioRepository repository,
                               PasswordEncoder passwordEncoder,
                               @Value("${gfinance.admin.username:}") String adminUsername,
                               @Value("${gfinance.admin.password:}") String adminPassword) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.adminUsername = adminUsername;
        this.adminPassword = adminPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (repository.count() > 0) {
            return; // já existe usuário: não faz nada
        }

        if (adminUsername.isBlank() || adminPassword.isBlank()) {
            throw new IllegalStateException("Nenhum usuário cadastrado. Defina as variáveis de ambiente "
                    + "ADMIN_USERNAME e ADMIN_PASSWORD para criar o primeiro administrador.");
        }
        if (adminUsername.length() > 50) {
            throw new IllegalStateException("ADMIN_USERNAME deve ter no máximo 50 caracteres.");
        }
        if (adminPassword.length() < TAMANHO_MINIMO_DA_SENHA) {
            // Atenção: a mensagem fala do tamanho, nunca mostra a senha.
            throw new IllegalStateException("ADMIN_PASSWORD deve ter pelo menos "
                    + TAMANHO_MINIMO_DA_SENHA + " caracteres.");
        }

        String hash = passwordEncoder.encode(adminPassword);
        repository.save(new Usuario(adminUsername, hash, LocalDateTime.now(FUSO)));
        log.info("Administrador inicial '{}' criado.", adminUsername);
    }
}