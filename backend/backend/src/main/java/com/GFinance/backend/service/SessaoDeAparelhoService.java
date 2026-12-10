package com.GFinance.backend.service;

import com.GFinance.backend.model.SessaoDeAparelho;
import com.GFinance.backend.model.Usuario;
import com.GFinance.backend.repository.SessaoDeAparelhoRepository;
import com.GFinance.backend.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

/**
 * Sessão por aparelho (app do iPhone/iPad).
 * O token é aleatório (256 bits), vai uma única vez para o aparelho (que o guarda no Keychain)
 * e no banco fica só o hash SHA-256. Vence em {@link #VALIDADE} e pode ser revogado.
 */
@Service
public class SessaoDeAparelhoService {

    private static final Logger log = LoggerFactory.getLogger(SessaoDeAparelhoService.class);
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    public static final Duration VALIDADE = Duration.ofDays(30);
    private static final Duration INTERVALO_PARA_REGISTRAR_USO = Duration.ofMinutes(5);
    private static final Duration GUARDAR_VENCIDAS_POR = Duration.ofDays(30);
    private static final int BYTES_DO_TOKEN = 32;
    private static final int TAMANHO_MAXIMO_DO_TOKEN = 100;
    private static final int TAMANHO_MAXIMO_DO_NOME = 80;
    private static final String NOME_PADRAO = "Aparelho";

    private final SessaoDeAparelhoRepository repository;
    private final UsuarioRepository usuarioRepository;
    private final SecureRandom aleatorio = new SecureRandom();

    public SessaoDeAparelhoService(SessaoDeAparelhoRepository repository, UsuarioRepository usuarioRepository) {
        this.repository = repository;
        this.usuarioRepository = usuarioRepository;
    }

    public record NovaSessao(String token, LocalDateTime expiraEm) {
        @Override
        public String toString() {
            return "NovaSessao[token=***, expiraEm=" + expiraEm + "]";
        }
    }

    /** Cria a sessão de um usuário que JÁ foi autenticado com usuário e senha. */
    @Transactional
    public NovaSessao criar(String username, String nomeDoAparelho) {
        Usuario usuario = usuarioRepository.findByUsername(username).orElseThrow(LoginInvalidoException::new);
        LocalDateTime agora = LocalDateTime.now(FUSO);
        LocalDateTime expiraEm = agora.plus(VALIDADE);
        String token = gerarToken();
        repository.save(new SessaoDeAparelho(usuario, hash(token), limparNome(nomeDoAparelho), agora, expiraEm));
        log.info("Sessão de aparelho criada: usuário id={}", usuario.getId());
        return new NovaSessao(token, expiraEm);
    }

    /** Devolve o usuário dono do token, se a sessão existir, estiver válida e o usuário estiver ativo. */
    @Transactional
    public Optional<String> autenticar(String token) {
        if (!formatoValido(token)) {
            return Optional.empty();
        }
        LocalDateTime agora = LocalDateTime.now(FUSO);
        return repository.findByHashDoToken(hash(token))
                .filter(sessao -> sessao.estaValida(agora))
                .filter(sessao -> sessao.getUsuario().isAtivo())
                .map(sessao -> {
                    sessao.registrarUso(agora, INTERVALO_PARA_REGISTRAR_USO);
                    return sessao.getUsuario().getUsername();
                });
    }

    /** "Sair" no aparelho: o token deixa de valer na hora. */
    @Transactional
    public void revogar(String token) {
        if (!formatoValido(token)) {
            return;
        }
        LocalDateTime agora = LocalDateTime.now(FUSO);
        repository.findByHashDoToken(hash(token)).ifPresent(sessao -> {
            sessao.revogar(agora);
            log.info("Sessão de aparelho encerrada: usuário id={}", sessao.getUsuario().getId());
        });
    }

    @Transactional
    public int apagarAntigas() {
        return repository.apagarAntigas(LocalDateTime.now(FUSO).minus(GUARDAR_VENCIDAS_POR));
    }

    private static boolean formatoValido(String token) {
        return token != null && !token.isBlank() && token.length() <= TAMANHO_MAXIMO_DO_TOKEN;
    }

    private String gerarToken() {
        byte[] bytes = new byte[BYTES_DO_TOKEN];
        aleatorio.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String hash(String token) {
        try {
            byte[] resumo = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(resumo);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponível", e);
        }
    }

    /** O nome vem do app (ex.: "iPhone 15"). Sem caracteres de controle e com tamanho limitado. */
    private static String limparNome(String nome) {
        if (nome == null) {
            return NOME_PADRAO;
        }
        String limpo = nome.replaceAll("\\p{Cntrl}", "").strip();
        if (limpo.isEmpty()) {
            return NOME_PADRAO;
        }
        return limpo.length() > TAMANHO_MAXIMO_DO_NOME ? limpo.substring(0, TAMANHO_MAXIMO_DO_NOME) : limpo;
    }
}
