package com.GFinance.backend.service;

import com.GFinance.backend.model.ChaveIdempotencia;
import com.GFinance.backend.repository.ChaveIdempotenciaRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Optional;
import java.util.function.Supplier;
import java.util.regex.Pattern;

@Service
public class IdempotenciaService {

    public static final String CABECALHO = "Idempotency-Key";

    private static final Pattern FORMATO_DA_CHAVE = Pattern.compile("^[A-Za-z0-9_-]{1,64}$");

    private final ChaveIdempotenciaRepository repository;
    private final TransactionTemplate transacao;
    private final JsonMapper jsonMapper;

    public IdempotenciaService(ChaveIdempotenciaRepository repository, TransactionTemplate transacao,
                               JsonMapper jsonMapper) {
        this.repository = repository;
        this.transacao = transacao;
        this.jsonMapper = jsonMapper;
    }

    public ResponseEntity<?> criarUmaVez(String chave, String rota, Object pedido, Supplier<?> criacao) {
        if (chave == null) {
            return ResponseEntity.status(HttpStatus.CREATED).body(criacao.get());
        }
        validarFormato(chave);
        String hashDoPedido = calcularHash(jsonMapper.writeValueAsString(pedido));

        repository.apagarSeExpirada(chave, rota);
        Optional<ChaveIdempotencia> existente = repository.buscarValida(chave, rota);
        if (existente.isPresent()) {
            return repetirResposta(existente.get(), hashDoPedido);
        }

        try {
            String corpo = transacao.execute(status -> {
                reservarChave(chave, rota, hashDoPedido);
                String corpoGerado = jsonMapper.writeValueAsString(criacao.get());
                repository.registrarResposta(chave, rota, HttpStatus.CREATED.value(), corpoGerado);
                return corpoGerado;
            });
            return respostaJson(HttpStatus.CREATED.value(), corpo);
        } catch (ChaveJaReservadaException e) {
            return repository.buscarValida(chave, rota)
                    .map(gravada -> repetirResposta(gravada, hashDoPedido))
                    .orElseThrow(() -> new IllegalStateException("Chave de idempotência indisponível"));
        }
    }

    private void reservarChave(String chave, String rota, String hashDoPedido) {
        try {
            repository.reservar(chave, rota, hashDoPedido);
        } catch (DataIntegrityViolationException e) {
            throw new ChaveJaReservadaException();
        }
    }

    private ResponseEntity<?> repetirResposta(ChaveIdempotencia gravada, String hashDoPedido) {
        if (!gravada.getHashDoPedido().equals(hashDoPedido)) {
            throw new ChaveIdempotenciaInvalidaException(
                    "Esta Idempotency-Key já foi usada com outros dados. Gere uma chave nova.");
        }
        return respostaJson(gravada.getStatusDaResposta(), gravada.getCorpoDaResposta());
    }

    private static ResponseEntity<String> respostaJson(int status, String corpo) {
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON).body(corpo);
    }

    private static void validarFormato(String chave) {
        if (!FORMATO_DA_CHAVE.matcher(chave).matches()) {
            throw new ChaveIdempotenciaInvalidaException(
                    "Idempotency-Key inválida: use de 1 a 64 caracteres entre letras, números, '-' e '_'.");
        }
    }

    private static String calcularHash(String texto) {
        try {
            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(sha256.digest(texto.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static class ChaveJaReservadaException extends RuntimeException {
    }
}
