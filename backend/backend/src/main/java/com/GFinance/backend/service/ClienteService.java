package com.GFinance.backend.service;

import com.GFinance.backend.dto.ClienteListaResponse;
import com.GFinance.backend.dto.ClienteRequest;
import com.GFinance.backend.dto.ClienteResponse;
import com.GFinance.backend.model.Cliente;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.ClienteRepository;
import com.GFinance.backend.repository.RecebimentoRepository;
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
public class ClienteService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final ClienteRepository repository;
    private final RecebimentoRepository recebimentoRepository;
    private final ResponsavelService responsavelService;

    public ClienteService(ClienteRepository repository, RecebimentoRepository recebimentoRepository,
                          ResponsavelService responsavelService) {
        this.repository = repository;
        this.recebimentoRepository = recebimentoRepository;
        this.responsavelService = responsavelService;
    }

    @Transactional
    public ClienteResponse criar(ClienteRequest dados) {
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Cliente cliente = new Cliente();
        cliente.setNome(dados.name().trim());
        cliente.setOutrasInformacoes(dados.otherInfo());
        // Opcional: se não vier, começa com 0.
        cliente.setTotalAReceber(dados.totalToReceive() == null ? BigDecimal.ZERO : dados.totalToReceive());
        cliente.setResponsavel(responsavel);
        cliente.setDataHoraRegistro(LocalDateTime.now(FUSO));
        Cliente salvo = repository.save(cliente);
        return paraResponse(salvo, BigDecimal.ZERO); // cliente novo ainda não recebeu nada
    }

    /** GET /api/clients?search=&onlyPending= */
    @Transactional(readOnly = true)
    public ClienteListaResponse listar(String busca, boolean somentePendentes) {
        String texto = (busca == null) ? "" : busca.trim();

        // Total recebido de cada cliente, numa consulta só: { idDoCliente -> total }
        Map<Long, BigDecimal> recebidoPorCliente = recebimentoRepository.somarPorTodosOsClientes().stream()
                .collect(Collectors.toMap(TotalPorId::id, TotalPorId::total));

        List<ClienteResponse> itens = repository.findByNomeContainingIgnoreCaseOrderByNomeAsc(texto).stream()
                .map(c -> paraResponse(c, recebidoPorCliente.getOrDefault(c.getId(), BigDecimal.ZERO)))
                .filter(c -> !somentePendentes || c.pendingAmount().signum() > 0)
                .toList();

        BigDecimal totalPendente = itens.stream()
                .map(ClienteResponse::pendingAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new ClienteListaResponse(itens, Dinheiro.duasCasas(totalPendente));
    }

    @Transactional(readOnly = true)
    public ClienteResponse buscar(Long id) {
        Cliente cliente = buscarEntidade(id);
        return paraResponse(cliente, recebimentoRepository.somarPorCliente(id));
    }

    @Transactional
    public ClienteResponse editar(Long id, ClienteRequest dados) {
        Cliente cliente = buscarEntidade(id);
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        cliente.setNome(dados.name().trim());
        cliente.setOutrasInformacoes(dados.otherInfo());
        // Opcional: se não vier na edição, mantém o valor que já estava.
        if (dados.totalToReceive() != null) {
            cliente.setTotalAReceber(dados.totalToReceive());
        }
        cliente.setResponsavel(responsavel);
        Cliente salvo = repository.save(cliente);
        return paraResponse(salvo, recebimentoRepository.somarPorCliente(id));
    }

    public Cliente buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RegistroNaoEncontradoException("Cliente não encontrado."));
    }

    /**
     * Regra do contrato: pendingAmount = max(totalToReceive - totalReceived, 0).
     * Nunca fica negativo: se a pessoa pagou a mais, o pendente é 0 (não existe crédito).
     */
    private ClienteResponse paraResponse(Cliente c, BigDecimal totalRecebido) {
        BigDecimal aReceber = Dinheiro.duasCasas(c.getTotalAReceber());
        BigDecimal recebido = Dinheiro.duasCasas(totalRecebido);
        BigDecimal pendente = aReceber.subtract(recebido).max(BigDecimal.ZERO);
        return new ClienteResponse(c.getId(), c.getNome(), c.getOutrasInformacoes(),
                aReceber, recebido, Dinheiro.duasCasas(pendente));
    }
}
