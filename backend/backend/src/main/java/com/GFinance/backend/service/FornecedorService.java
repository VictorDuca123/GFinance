package com.GFinance.backend.service;

import com.GFinance.backend.dto.FornecedorRequest;
import com.GFinance.backend.dto.FornecedorResponse;
import com.GFinance.backend.model.Fornecedor;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.FornecedorRepository;
import com.GFinance.backend.repository.SaidaRepository;
import com.GFinance.backend.repository.TotalPorId;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class FornecedorService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final FornecedorRepository repository;
    private final SaidaRepository saidaRepository;
    private final ResponsavelService responsavelService;

    public FornecedorService(FornecedorRepository repository, SaidaRepository saidaRepository,
                             ResponsavelService responsavelService) {
        this.repository = repository;
        this.saidaRepository = saidaRepository;
        this.responsavelService = responsavelService;
    }

    @Transactional
    public FornecedorResponse criar(FornecedorRequest dados) {
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Fornecedor fornecedor = new Fornecedor();
        fornecedor.setNome(dados.name().trim());
        fornecedor.setOutrasInformacoes(dados.otherInfo());
        fornecedor.setResponsavel(responsavel);
        fornecedor.setDataHoraRegistro(LocalDateTime.now(FUSO));
        Fornecedor salvo = repository.save(fornecedor);
        return paraResponse(salvo, BigDecimal.ZERO); // fornecedor novo ainda não tem saídas
    }

    /** GET /api/suppliers?search= */
    @Transactional(readOnly = true)
    public List<FornecedorResponse> listar(String busca) {
        String texto = (busca == null) ? "" : busca.trim();
        Map<Long, BigDecimal> pagoPorFornecedor = saidaRepository.somarPorTodosOsFornecedores().stream()
                .collect(Collectors.toMap(TotalPorId::id, TotalPorId::total));
        return repository.findByNomeContainingIgnoreCaseOrderByNomeAsc(texto).stream()
                .map(f -> paraResponse(f, pagoPorFornecedor.getOrDefault(f.getId(), BigDecimal.ZERO)))
                .toList();
    }

    @Transactional(readOnly = true)
    public FornecedorResponse buscar(Long id) {
        return paraResponse(buscarEntidade(id), saidaRepository.somarPorFornecedor(id));
    }

    @Transactional
    public FornecedorResponse editar(Long id, FornecedorRequest dados) {
        Fornecedor fornecedor = buscarEntidade(id);
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        fornecedor.setNome(dados.name().trim());
        fornecedor.setOutrasInformacoes(dados.otherInfo());
        fornecedor.setResponsavel(responsavel);
        Fornecedor salvo = repository.save(fornecedor);
        return paraResponse(salvo, saidaRepository.somarPorFornecedor(id));
    }

    public Fornecedor buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RegistroNaoEncontradoException("Fornecedor não encontrado."));
    }

    private FornecedorResponse paraResponse(Fornecedor f, BigDecimal totalPago) {
        return new FornecedorResponse(f.getId(), f.getNome(), f.getOutrasInformacoes(),
                Dinheiro.duasCasas(totalPago));
    }
}
