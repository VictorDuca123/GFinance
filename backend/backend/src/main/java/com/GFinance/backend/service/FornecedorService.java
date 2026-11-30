package com.GFinance.backend.service;

import com.GFinance.backend.dto.FornecedorRequest;
import com.GFinance.backend.dto.FornecedorResponse;
import com.GFinance.backend.model.Fornecedor;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.FornecedorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Service
public class FornecedorService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final String TIPO = "FORNECEDOR";

    private final FornecedorRepository repository;
    private final ResponsavelService responsavelService;
    private final IdempotenciaService idempotenciaService;

    public FornecedorService(FornecedorRepository repository, ResponsavelService responsavelService,
                             IdempotenciaService idempotenciaService) {
        this.repository = repository;
        this.responsavelService = responsavelService;
        this.idempotenciaService = idempotenciaService;
    }

    @Transactional
    public FornecedorResponse criar(FornecedorRequest dados, String chave) {
        Optional<Long> jaCriado = idempotenciaService.buscar(chave, TIPO);
        if (jaCriado.isPresent()) {
            return buscar(jaCriado.get());
        }
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Fornecedor fornecedor = new Fornecedor();
        fornecedor.setNome(dados.nome().trim());
        fornecedor.setOutrasInformacoes(dados.outrasInformacoes());
        fornecedor.setResponsavel(responsavel);
        fornecedor.setDataHoraRegistro(LocalDateTime.now(FUSO));
        Fornecedor salvo = repository.save(fornecedor);
        idempotenciaService.registrar(chave, TIPO, salvo.getId());
        return paraResponse(salvo);
    }

    @Transactional(readOnly = true)
    public List<FornecedorResponse> listar() {
        return repository.findAllByOrderByNomeAsc().stream().map(this::paraResponse).toList();
    }

    @Transactional(readOnly = true)
    public FornecedorResponse buscar(Long id) {
        return paraResponse(buscarEntidade(id));
    }

    @Transactional
    public FornecedorResponse editar(Long id, FornecedorRequest dados) {
        Fornecedor fornecedor = buscarEntidade(id);
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        fornecedor.setNome(dados.nome().trim());
        fornecedor.setOutrasInformacoes(dados.outrasInformacoes());
        fornecedor.setResponsavel(responsavel);
        return paraResponse(repository.save(fornecedor));
    }

    public Fornecedor buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RegistroNaoEncontradoException("Fornecedor não encontrado."));
    }

    private FornecedorResponse paraResponse(Fornecedor f) {
        return new FornecedorResponse(
                f.getId(),
                f.getNome(),
                f.getOutrasInformacoes(),
                f.getDataHoraRegistro(),
                f.getResponsavel().getId(),
                f.getResponsavel().getNome()
        );
    }
}