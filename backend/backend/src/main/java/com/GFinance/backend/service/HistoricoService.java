package com.GFinance.backend.service;

import com.GFinance.backend.dto.HistoricoResponse;
import com.GFinance.backend.repository.HistoricoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class HistoricoService {

    private final HistoricoRepository repository;

    public HistoricoService(HistoricoRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<HistoricoResponse> listar() {
        return repository.findAllByOrderByDataHoraDescIdDesc().stream()
                .map(h -> new HistoricoResponse(
                        h.getId(),
                        h.getDataHora(),
                        h.getResponsavel().getId(),
                        h.getResponsavel().getNome(),
                        h.getAcao(),
                        h.getTipoRegistro(),
                        h.getIdRegistro()))
                .toList();
    }
}