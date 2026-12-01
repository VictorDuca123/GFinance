package com.GFinance.backend.service;

import com.GFinance.backend.dto.HistoricoPaginaResponse;
import com.GFinance.backend.dto.HistoricoResponse;
import com.GFinance.backend.model.*;
import com.GFinance.backend.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class HistoricoService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final int TAMANHO_MAXIMO = 100;

    private final HistoricoRepository repository;
    private final ClienteRepository clienteRepository;
    private final FornecedorRepository fornecedorRepository;
    private final RecebimentoRepository recebimentoRepository;
    private final SaidaRepository saidaRepository;

    public HistoricoService(HistoricoRepository repository, ClienteRepository clienteRepository,
                            FornecedorRepository fornecedorRepository, RecebimentoRepository recebimentoRepository,
                            SaidaRepository saidaRepository) {
        this.repository = repository;
        this.clienteRepository = clienteRepository;
        this.fornecedorRepository = fornecedorRepository;
        this.recebimentoRepository = recebimentoRepository;
        this.saidaRepository = saidaRepository;
    }

    /** GET /api/activities?startDate=&endDate=&page=0&size=50 */
    @Transactional(readOnly = true)
    public HistoricoPaginaResponse listar(LocalDate inicio, LocalDate fim, int pagina, int tamanho) {
        Periodo.validar(inicio, fim);
        if (pagina < 0) {
            throw new RegraDeNegocioException("A página não pode ser negativa.");
        }
        if (tamanho < 1 || tamanho > TAMANHO_MAXIMO) {
            throw new RegraDeNegocioException("O tamanho da página deve ser de 1 a " + TAMANHO_MAXIMO + ".");
        }

        // Sem data = sem limite. A data final entra inteira (até 23:59:59).
        LocalDateTime de = (inicio == null) ? LocalDateTime.of(1900, 1, 1, 0, 0) : inicio.atStartOfDay();
        LocalDateTime ate = (fim == null) ? LocalDateTime.of(9999, 1, 1, 0, 0) : fim.plusDays(1).atStartOfDay();

        Page<Historico> resultado = repository.buscarPorPeriodo(de, ate, PageRequest.of(pagina, tamanho));
        List<Historico> linhas = resultado.getContent();

        // Busca de uma vez os registros citados nesta página, separados por tipo.
        Map<Long, Cliente> clientes = porId(clienteRepository.findAllById(ids(linhas, "CLIENTE")), Cliente::getId);
        Map<Long, Fornecedor> fornecedores = porId(fornecedorRepository.findAllById(ids(linhas, "FORNECEDOR")), Fornecedor::getId);
        Map<Long, Recebimento> recebimentos = porId(recebimentoRepository.findAllById(ids(linhas, "RECEBIMENTO")), Recebimento::getId);
        Map<Long, Saida> saidas = porId(saidaRepository.findAllById(ids(linhas, "SAIDA")), Saida::getId);

        List<HistoricoResponse> itens = linhas.stream().map(h -> {
            String nome = null;
            BigDecimal valor = null;
            switch (h.getTipoRegistro()) {
                case "CLIENTE" -> {
                    Cliente c = clientes.get(h.getIdRegistro());
                    nome = (c == null) ? null : c.getNome();
                }
                case "FORNECEDOR" -> {
                    Fornecedor f = fornecedores.get(h.getIdRegistro());
                    nome = (f == null) ? null : f.getNome();
                }
                case "RECEBIMENTO" -> {
                    Recebimento r = recebimentos.get(h.getIdRegistro());
                    if (r != null) {
                        nome = r.getCliente().getNome();   // nome do cliente que pagou
                        valor = Dinheiro.duasCasas(r.getValor());
                    }
                }
                case "SAIDA" -> {
                    Saida s = saidas.get(h.getIdRegistro());
                    if (s != null) {
                        nome = s.getFornecedor().getNome(); // nome do fornecedor que recebeu
                        valor = Dinheiro.duasCasas(s.getValor());
                    }
                }
                default -> { }
            }
            return new HistoricoResponse(
                    h.getId(),
                    h.getResponsavel().getNome(),
                    h.getAcao(),
                    h.getTipoRegistro(),
                    h.getIdRegistro(),
                    nome,
                    valor,
                    h.getDataHora().atZone(FUSO).toOffsetDateTime()); // ex.: 2026-11-30T18:56:33-03:00
        }).toList();

        return new HistoricoPaginaResponse(itens, pagina, tamanho, resultado.getTotalElements());
    }

    private static List<Long> ids(List<Historico> linhas, String tipo) {
        return linhas.stream()
                .filter(h -> tipo.equals(h.getTipoRegistro()))
                .map(Historico::getIdRegistro)
                .distinct()
                .toList();
    }

    private static <T> Map<Long, T> porId(List<T> lista, Function<T, Long> id) {
        return lista.stream().collect(Collectors.toMap(id, Function.identity()));
    }
}
