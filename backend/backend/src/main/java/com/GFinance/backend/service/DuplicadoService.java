package com.GFinance.backend.service;

import com.GFinance.backend.dto.DuplicadoResponse;
import com.GFinance.backend.dto.ManterDuplicadoRequest;
import com.GFinance.backend.repository.DuplicadoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/** Aviso de possíveis repetidos na tela inicial. Só avisa: apagar ou manter é decisão da pessoa. */
@Service
public class DuplicadoService {

    /** Repetidos mais antigos que isso não são mais avisados. */
    private static final int DIAS_AVISANDO = 30;
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final DuplicadoRepository repository;

    public DuplicadoService(DuplicadoRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<DuplicadoResponse> listar() {
        LocalDateTime desde = LocalDateTime.now(FUSO).minusDays(DIAS_AVISANDO);
        return Stream.of(DuplicadoRepository.ENTRADA, DuplicadoRepository.SAIDA)
                .flatMap(tipo -> repository.listar(tipo, desde).stream())
                .sorted(Comparator.comparing((DuplicadoResponse d) -> d.repeated().dateTime()).reversed())
                .toList();
    }

    @Transactional
    public void manter(ManterDuplicadoRequest pedido) {
        if (!repository.existe(pedido.recordType(), pedido.recordId())) {
            throw new RegistroNaoEncontradoException("Este registro não existe mais. Ele pode já ter sido apagado.");
        }
        repository.manter(pedido.recordType(), pedido.recordId());
    }

    /** A pessoa já respondeu "salvar outra" antes de gravar: a tela inicial não pergunta de novo. */
    void manterSeConfirmado(Boolean confirmado, String tipo, Long id) {
        if (Boolean.TRUE.equals(confirmado)) {
            repository.manter(tipo, id);
        }
    }
}
