package com.GFinance.backend.service;

import com.GFinance.backend.dto.ResponsavelResponse;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.ResponsavelRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ResponsavelService {

    private final ResponsavelRepository repository;

    public ResponsavelService(ResponsavelRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<ResponsavelResponse> listarAtivos() {
        return repository.findByAtivoTrueOrderByNomeAsc().stream()
                .map(r -> new ResponsavelResponse(r.getId(), r.getNome()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Responsavel buscarAtivo(Long id) {
        if (id == null) {
            throw new ResponsavelInvalidoException("O responsável é obrigatório.");
        }
        return repository.findById(id)
                .filter(Responsavel::getAtivo)
                .orElseThrow(() -> new ResponsavelInvalidoException("Responsável inexistente ou inativo."));
    }
}