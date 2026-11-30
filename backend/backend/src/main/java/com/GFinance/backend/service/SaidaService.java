package com.GFinance.backend.service;

import com.GFinance.backend.dto.SaidaRequest;
import com.GFinance.backend.dto.SaidaResponse;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.model.Saida;
import com.GFinance.backend.repository.SaidaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Service
public class SaidaService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final String TIPO = "SAIDA";

    private final SaidaRepository repository;
    private final FornecedorService fornecedorService;
    private final ResponsavelService responsavelService;
    private final IdempotenciaService idempotenciaService;

    public SaidaService(SaidaRepository repository, FornecedorService fornecedorService,
                        ResponsavelService responsavelService, IdempotenciaService idempotenciaService) {
        this.repository = repository;
        this.fornecedorService = fornecedorService;
        this.responsavelService = responsavelService;
        this.idempotenciaService = idempotenciaService;
    }

    @Transactional
    public SaidaResponse criar(SaidaRequest dados, String chave) {
        Optional<Long> jaCriado = idempotenciaService.buscar(chave, TIPO);
        if (jaCriado.isPresent()) {
            return buscar(jaCriado.get());
        }
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Saida saida = new Saida();
        saida.setDescricao(dados.descricao().trim());
        saida.setValor(dados.valor());
        saida.setDataSaida(dados.dataSaida());
        if (dados.fornecedorId() != null) {
            saida.setFornecedor(fornecedorService.buscarEntidade(dados.fornecedorId()));
        }
        saida.setResponsavel(responsavel);
        saida.setDataHoraRegistro(LocalDateTime.now(FUSO));
        Saida salva = repository.save(saida);
        idempotenciaService.registrar(chave, TIPO, salva.getId());
        return paraResponse(salva);
    }

    @Transactional(readOnly = true)
    public List<SaidaResponse> listar() {
        return repository.findAllByOrderByDataSaidaDescIdDesc().stream().map(this::paraResponse).toList();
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
                s.getDescricao(),
                s.getValor(),
                s.getDataSaida(),
                s.getFornecedor() != null ? s.getFornecedor().getId() : null,
                s.getFornecedor() != null ? s.getFornecedor().getNome() : null,
                s.getDataHoraRegistro(),
                s.getResponsavel().getId(),
                s.getResponsavel().getNome()
        );
    }
}