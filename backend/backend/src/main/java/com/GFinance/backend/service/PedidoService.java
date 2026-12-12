package com.GFinance.backend.service;

import com.GFinance.backend.dto.PedidoRequest;
import com.GFinance.backend.dto.PedidoResponse;
import com.GFinance.backend.model.Cliente;
import com.GFinance.backend.model.Pedido;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.PedidoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

/** Pedidos de um cliente: só anotar e listar (do mais novo para o mais antigo). */
@Service
public class PedidoService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final PedidoRepository repository;
    private final ClienteService clienteService;
    private final ResponsavelService responsavelService;

    public PedidoService(PedidoRepository repository, ClienteService clienteService,
                         ResponsavelService responsavelService) {
        this.repository = repository;
        this.clienteService = clienteService;
        this.responsavelService = responsavelService;
    }

    @Transactional
    public PedidoResponse criar(Long clienteId, PedidoRequest dados) {
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Cliente cliente = clienteService.buscarEntidade(clienteId);

        Pedido pedido = new Pedido();
        pedido.setCliente(cliente);
        pedido.setDescricao(dados.description().strip());
        pedido.setResponsavel(responsavel);
        pedido.setDataHoraRegistro(LocalDateTime.now(FUSO).withNano(0));
        return paraResponse(repository.save(pedido));
    }

    @Transactional(readOnly = true)
    public List<PedidoResponse> listar(Long clienteId) {
        clienteService.buscarEntidade(clienteId); // 404 se o cliente não existe
        return repository.listarDoCliente(clienteId).stream().map(PedidoService::paraResponse).toList();
    }

    private static PedidoResponse paraResponse(Pedido p) {
        return new PedidoResponse(
                p.getId(),
                p.getCliente().getId(),
                p.getDescricao(),
                p.getResponsavel().getNome(),
                p.getDataHoraRegistro().atZone(FUSO).toOffsetDateTime());
    }
}
