package com.GFinance.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/**
 * Confere a senha de exclusão, definida no servidor (variável DELETE_PASSWORD), separada do login.
 * Depois de {@value #LIMITE_DE_ERROS} senhas erradas seguidas, a exclusão fica bloqueada por alguns minutos.
 */
@Service
public class SenhaDeExclusaoService {

    private static final Logger log = LoggerFactory.getLogger(SenhaDeExclusaoService.class);

    static final int LIMITE_DE_ERROS = 5;
    static final Duration BLOQUEIO = Duration.ofMinutes(5);

    private final byte[] resumoDaSenha;
    private final Clock relogio;

    private int errosSeguidos;
    private Instant bloqueadaAte = Instant.MIN;

    @Autowired
    public SenhaDeExclusaoService(@Value("${gfinance.exclusao.senha:}") String senha) {
        this(senha, Clock.systemUTC());
    }

    SenhaDeExclusaoService(String senha, Clock relogio) {
        this.resumoDaSenha = (senha == null || senha.isBlank()) ? null : resumo(senha);
        this.relogio = relogio;
    }

    public synchronized void conferir(String senhaDigitada) {
        if (resumoDaSenha == null) {
            throw new ExclusaoIndisponivelException(
                    "A exclusão ainda não foi configurada no servidor (falta a senha de exclusão).", false);
        }
        Instant agora = relogio.instant();
        if (agora.isBefore(bloqueadaAte)) {
            throw new ExclusaoIndisponivelException(
                    "Muitas senhas erradas. Tente excluir de novo em alguns minutos.", true);
        }
        // Compara os resumos em tempo constante: o tempo da resposta não revela a senha.
        if (!MessageDigest.isEqual(resumoDaSenha, resumo(senhaDigitada == null ? "" : senhaDigitada))) {
            errosSeguidos++;
            if (errosSeguidos >= LIMITE_DE_ERROS) {
                errosSeguidos = 0;
                bloqueadaAte = agora.plus(BLOQUEIO);
                log.warn("Exclusão bloqueada por {} minutos após {} senhas de exclusão erradas.",
                        BLOQUEIO.toMinutes(), LIMITE_DE_ERROS);
                throw new ExclusaoIndisponivelException(
                        "Muitas senhas erradas. Tente excluir de novo em alguns minutos.", true);
            }
            throw new SenhaDeExclusaoInvalidaException("Senha de exclusão incorreta.");
        }
        errosSeguidos = 0;
    }

    private static byte[] resumo(String texto) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(texto.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
