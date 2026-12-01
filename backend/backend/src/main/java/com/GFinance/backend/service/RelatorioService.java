package com.GFinance.backend.service;

import com.GFinance.backend.dto.RelatorioMensalResponse;
import com.GFinance.backend.dto.RelatorioResponse;
import com.GFinance.backend.repository.RecebimentoRepository;
import com.GFinance.backend.repository.SaidaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

@Service
public class RelatorioService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final int MAXIMO_DE_MESES = 24;

    private final RecebimentoRepository recebimentoRepository;
    private final SaidaRepository saidaRepository;

    public RelatorioService(RecebimentoRepository recebimentoRepository, SaidaRepository saidaRepository) {
        this.recebimentoRepository = recebimentoRepository;
        this.saidaRepository = saidaRepository;
    }

    /** GET /api/reports/period?startDate=&endDate= */
    @Transactional(readOnly = true)
    public RelatorioResponse porPeriodo(LocalDate inicio, LocalDate fim) {
        Periodo.validar(inicio, fim);
        BigDecimal recebimentos = Dinheiro.duasCasas(recebimentoRepository.somarPorPeriodo(inicio, fim));
        BigDecimal saidas = Dinheiro.duasCasas(saidaRepository.somarPorPeriodo(inicio, fim));
        return new RelatorioResponse(inicio, fim, recebimentos, saidas, recebimentos.subtract(saidas));
    }

    /**
     * GET /api/reports/monthly?months=6
     * Do mês mais antigo para o atual, incluindo meses sem movimento (com zeros).
     */
    @Transactional(readOnly = true)
    public List<RelatorioMensalResponse> mensal(int meses) {
        if (meses < 1 || meses > MAXIMO_DE_MESES) {
            throw new RegraDeNegocioException("A quantidade de meses deve ser de 1 a " + MAXIMO_DE_MESES + ".");
        }
        YearMonth mesAtual = YearMonth.now(FUSO);
        List<RelatorioMensalResponse> resultado = new ArrayList<>();
        for (int i = meses - 1; i >= 0; i--) {
            YearMonth mes = mesAtual.minusMonths(i);
            LocalDate primeiroDia = mes.atDay(1);
            LocalDate ultimoDia = mes.atEndOfMonth();
            BigDecimal recebimentos = Dinheiro.duasCasas(recebimentoRepository.somarPorPeriodo(primeiroDia, ultimoDia));
            BigDecimal saidas = Dinheiro.duasCasas(saidaRepository.somarPorPeriodo(primeiroDia, ultimoDia));
            resultado.add(new RelatorioMensalResponse(mes.toString(), recebimentos, saidas,
                    recebimentos.subtract(saidas)));
        }
        return resultado;
    }
}
