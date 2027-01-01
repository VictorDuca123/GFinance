package com.GFinance.backend.service;

import com.GFinance.backend.dto.SaidaRequest;
import com.GFinance.backend.dto.SaidaResponse;
import com.GFinance.backend.model.Fornecedor;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.model.Saida;
import com.GFinance.backend.repository.DuplicadoRepository;
import com.GFinance.backend.repository.SaidaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Service
public class SaidaService {

    public static final String NOME_FORNECEDOR_EXCLUIDO = "Fornecedor excluído";

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final SaidaRepository repository;
    private final FornecedorService fornecedorService;
    private final ResponsavelService responsavelService;
    private final DuplicadoService duplicados;

    public SaidaService(SaidaRepository repository, FornecedorService fornecedorService,
                        ResponsavelService responsavelService, DuplicadoService duplicados) {
        this.repository = repository;
        this.fornecedorService = fornecedorService;
        this.responsavelService = responsavelService;
        this.duplicados = duplicados;
    }

    @Transactional
    public SaidaResponse criar(SaidaRequest dados) {
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Fornecedor fornecedor = fornecedorService.buscarEntidade(dados.supplierId());
        Saida saida = new Saida();
        saida.setFornecedor(fornecedor);
        String descricao = dados.description();
        saida.setDescricao(descricao == null || descricao.isBlank() ? null : descricao.trim());
        saida.setValor(dados.amount());
        saida.setDataSaida(dados.date());
        saida.setResponsavel(responsavel);
        saida.setDataHoraRegistro(LocalDateTime.now(FUSO).withNano(0));
        Saida salva = repository.save(saida);
        duplicados.manterSeConfirmado(dados.duplicateConfirmed(), DuplicadoRepository.SAIDA, salva.getId());
        return paraResponse(salva);
    }

    @Transactional(readOnly = true)
    public List<SaidaResponse> listar(LocalDate inicio, LocalDate fim) {
        Periodo.validar(inicio, fim);
        return repository.filtrar(inicio, fim).stream().map(this::paraResponse).toList();
    }

    @Transactional(readOnly = true)
    public SaidaResponse buscar(Long id) {
        return repository.findById(id)
                .map(this::paraResponse)
                .orElseThrow(() -> new RegistroNaoEncontradoException("Saída não encontrada."));
    }

    private SaidaResponse paraResponse(Saida s) {
        return new SaidaResponse(
                s.getId(),
                s.getFornecedor() == null ? null : s.getFornecedor().getId(),
                s.getFornecedor() == null ? NOME_FORNECEDOR_EXCLUIDO : s.getFornecedor().getNome(),
                s.getDescricao(),
                Dinheiro.duasCasas(s.getValor()),
                s.getDataSaida(),
                s.getResponsavel().getNome(),
                s.getDataHoraRegistro().atZone(FUSO).toOffsetDateTime()
        );
    }
}
