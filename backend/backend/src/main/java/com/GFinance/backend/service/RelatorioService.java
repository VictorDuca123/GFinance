package com.GFinance.backend.service;

import com.GFinance.backend.dto.RelatorioResponse;
import com.GFinance.backend.repository.RecebimentoRepository;
import com.GFinance.backend.repository.SaidaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

@Service
public class RelatorioService {

    private final RecebimentoRepository recebimentoRepository;
    private final SaidaRepository saidaRepository;

    public RelatorioService(RecebimentoRepository recebimentoRepository, SaidaRepository saidaRepository) {
        this.recebimentoRepository = recebimentoRepository;
        this.saidaRepository = saidaRepository;
    }

    @Transactional(readOnly = true)
    public RelatorioResponse resumo(LocalDate inicio, LocalDate fim) {
        if (inicio.isAfter(fim)) {
            throw new RegraDeNegocioException("A data inicial não pode ser depois da data final.");
        }
        BigDecimal recebimentos = recebimentoRepository.somarPorPeriodo(inicio, fim);
        BigDecimal saidas = saidaRepository.somarPorPeriodo(inicio, fim);
        BigDecimal resultado = recebimentos.subtract(saidas);
        return new RelatorioResponse(inicio, fim, recebimentos, saidas, resultado);
    }
}