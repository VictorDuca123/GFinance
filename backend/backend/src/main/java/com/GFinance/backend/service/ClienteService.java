package com.GFinance.backend.service;

import com.GFinance.backend.dto.ClienteRequest;
import com.GFinance.backend.dto.ClienteResponse;
import com.GFinance.backend.model.Cliente;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.ClienteRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Service
public class ClienteService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final String TIPO = "CLIENTE";

    private final ClienteRepository repository;
    private final ResponsavelService responsavelService;
    private final IdempotenciaService idempotenciaService;

    public ClienteService(ClienteRepository repository, ResponsavelService responsavelService,
                          IdempotenciaService idempotenciaService) {
        this.repository = repository;
        this.responsavelService = responsavelService;
        this.idempotenciaService = idempotenciaService;
    }

    @Transactional
    public ClienteResponse criar(ClienteRequest dados, String chave) {
        Optional<Long> jaCriado = idempotenciaService.buscar(chave, TIPO);
        if (jaCriado.isPresent()) {
            return buscar(jaCriado.get());
        }
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Cliente cliente = new Cliente();
        cliente.setNome(dados.nome().trim());
        cliente.setOutrasInformacoes(dados.outrasInformacoes());
        cliente.setResponsavel(responsavel);
        cliente.setDataHoraRegistro(LocalDateTime.now(FUSO));
        Cliente salvo = repository.save(cliente);
        idempotenciaService.registrar(chave, TIPO, salvo.getId());
        return paraResponse(salvo);
    }

    @Transactional(readOnly = true)
    public List<ClienteResponse> listar() {
        return repository.findAllByOrderByNomeAsc().stream().map(this::paraResponse).toList();
    }

    @Transactional(readOnly = true)
    public ClienteResponse buscar(Long id) {
        return paraResponse(buscarEntidade(id));
    }

    @Transactional
    public ClienteResponse editar(Long id, ClienteRequest dados) {
        Cliente cliente = buscarEntidade(id);
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        cliente.setNome(dados.nome().trim());
        cliente.setOutrasInformacoes(dados.outrasInformacoes());
        cliente.setResponsavel(responsavel);
        return paraResponse(repository.save(cliente));
    }

    public Cliente buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RegistroNaoEncontradoException("Cliente não encontrado."));
    }

    private ClienteResponse paraResponse(Cliente c) {
        return new ClienteResponse(
                c.getId(),
                c.getNome(),
                c.getOutrasInformacoes(),
                c.getTotalAReceber(),
                c.getDataHoraRegistro(),
                c.getResponsavel().getId(),
                c.getResponsavel().getNome()
        );
    }
}