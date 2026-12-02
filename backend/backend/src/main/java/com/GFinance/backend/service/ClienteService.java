package com.GFinance.backend.service;

import com.GFinance.backend.dto.ClienteListaResponse;
import com.GFinance.backend.dto.ClienteRequest;
import com.GFinance.backend.dto.ClienteResponse;
import com.GFinance.backend.model.Cliente;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.ClienteRepository;
import com.GFinance.backend.repository.RecebimentoRepository;
import com.GFinance.backend.repository.PadraoDeBusca;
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
        cliente.setTotalAReceber(dados.totalToReceive() == null ? BigDecimal.ZERO : dados.totalToReceive());
        cliente.setResponsavel(responsavel);
        cliente.setDataHoraRegistro(LocalDateTime.now(FUSO));
        Cliente salvo = repository.save(cliente);
        return paraResponse(salvo, BigDecimal.ZERO);
    }

    @Transactional(readOnly = true)
    public ClienteListaResponse listar(String busca, boolean somentePendentes) {

        Map<Long, BigDecimal> recebidoPorCliente = recebimentoRepository.somarPorTodosOsClientes().stream()
                .collect(Collectors.toMap(TotalPorId::id, TotalPorId::total));

        List<ClienteResponse> itens = repository.buscarPorNome(PadraoDeBusca.textoLiteral(busca)).stream()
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
        if (dados.totalToReceive() != null) {
            cliente.setTotalAReceber(dados.totalToReceive());
        }
        cliente.setResponsavel(responsavel);
        Cliente salvo = repository.save(cliente);
        return paraResponse(salvo, recebimentoRepository.somarPorCliente(id));
    }

    /** Pendente de agora: max(total a receber - total recebido, 0). */
    @Transactional(readOnly = true)
    public BigDecimal pendenteAtual(Cliente cliente) {
        return paraResponse(cliente, recebimentoRepository.somarPorCliente(cliente.getId())).pendingAmount();
    }

    /**
     * Ajusta o total a receber para o cliente ficar devendo exatamente {@code pendenteDepois},
     * dado o total já recebido (incluindo a entrada que acabou de ser gravada).
     */
    @Transactional
    public void definirPendente(Cliente cliente, BigDecimal totalRecebido, BigDecimal pendenteDepois,
                                Responsavel responsavel) {
        cliente.setTotalAReceber(Dinheiro.duasCasas(totalRecebido.add(pendenteDepois)));
        cliente.setResponsavel(responsavel);
        repository.save(cliente);
    }

    public Cliente buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RegistroNaoEncontradoException("Cliente não encontrado."));
    }

    private ClienteResponse paraResponse(Cliente c, BigDecimal totalRecebido) {
        BigDecimal aReceber = Dinheiro.duasCasas(c.getTotalAReceber());
        BigDecimal recebido = Dinheiro.duasCasas(totalRecebido);
        BigDecimal pendente = aReceber.subtract(recebido).max(BigDecimal.ZERO);
        return new ClienteResponse(c.getId(), c.getNome(), c.getOutrasInformacoes(),
                aReceber, recebido, Dinheiro.duasCasas(pendente));
    }
}
