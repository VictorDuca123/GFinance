package com.GFinance.backend.service;

import com.GFinance.backend.model.Usuario;
import com.GFinance.backend.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Service
public class AutenticacaoService {

    private static final Logger log = LoggerFactory.getLogger(AutenticacaoService.class);
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    static final int LIMITE_DE_ERROS = 5;
    static final int MINUTOS_DE_BLOQUEIO = 15;

    private final UsuarioRepository repository;
    private final PasswordEncoder passwordEncoder;

    // Hash de um texto qualquer. Serve só para gastar o mesmo tempo
    // quando o usuário não existe (assim ninguém descobre usuários pelo tempo de resposta).
    private final String hashFalso;

    public AutenticacaoService(UsuarioRepository repository, PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.hashFalso = passwordEncoder.encode("texto-qualquer-so-para-comparar");
    }

    /**
     * Confere usuário e senha. Devolve o username se estiver certo.
     * noRollbackFor: mesmo lançando o erro, o contador de tentativas precisa ser salvo no banco.
     */
    @Transactional(noRollbackFor = {LoginInvalidoException.class, UsuarioBloqueadoException.class})
    public String autenticar(String username, String senha) {
        LocalDateTime agora = LocalDateTime.now(FUSO);

        Usuario usuario = repository.findByUsername(username).orElse(null);
        if (usuario == null) {
            passwordEncoder.matches(senha, hashFalso);
            throw new LoginInvalidoException();
        }

        if (usuario.estaBloqueado(agora)) {
            throw new UsuarioBloqueadoException();
        }

        boolean senhaCerta = passwordEncoder.matches(senha, usuario.getSenhaHash());

        if (!usuario.isAtivo()) {
            throw new LoginInvalidoException();
        }

        if (!senhaCerta) {
            boolean acabouDeBloquear = usuario.registrarErro(agora, LIMITE_DE_ERROS, MINUTOS_DE_BLOQUEIO);
            if (acabouDeBloquear) {
                log.warn("Usuário id={} bloqueado por {} minutos após {} senhas erradas.",
                        usuario.getId(), MINUTOS_DE_BLOQUEIO, LIMITE_DE_ERROS);
                throw new UsuarioBloqueadoException();
            }
            throw new LoginInvalidoException();
        }

        usuario.registrarAcerto();
        log.info("Login feito: usuário id={}", usuario.getId());
        return usuario.getUsername();
    }
}