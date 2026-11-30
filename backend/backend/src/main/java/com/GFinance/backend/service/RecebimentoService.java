package com.GFinance.backend.service;

import com.GFinance.backend.dto.RecebimentoRequest;
import com.GFinance.backend.dto.RecebimentoResponse;
import com.GFinance.backend.model.Cliente;
import com.GFinance.backend.model.Recebimento;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.RecebimentoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Service
public class RecebimentoService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final RecebimentoRepository repository;
    private final ClienteService clienteService;
    private final ResponsavelService responsavelService;

    public RecebimentoService(RecebimentoRepository repository, ClienteService clienteService,
                              ResponsavelService responsavelService) {
        this.repository = repository;
        this.clienteService = clienteService;
        this.responsavelService = responsavelService;
    }

    /** Aceita qualquer valor maior que zero, mesmo acima do pendente (não existe crédito). */
    @Transactional
    public RecebimentoResponse criar(RecebimentoRequest dados) {
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Cliente cliente = clienteService.buscarEntidade(dados.clientId());
        Recebimento recebimento = new Recebimento();
        recebimento.setCliente(cliente);
        recebimento.setValor(dados.amount());
        recebimento.setDataRecebimento(dados.date());
        recebimento.setInformacoesAdicionais(dados.additionalInfo());
        recebimento.setResponsavel(responsavel);
        recebimento.setDataHoraRegistro(LocalDateTime.now(FUSO));
        return paraResponse(repository.save(recebimento));
    }

    /** GET /api/receipts?clientId=&startDate=&endDate= (todos opcionais) */
    @Transactional(readOnly = true)
    public List<RecebimentoResponse> listar(Long clienteId, LocalDate inicio, LocalDate fim) {
        Periodo.validar(inicio, fim);
        return repository.filtrar(clienteId, inicio, fim).stream().map(this::paraResponse).toList();
    }

    @Transactional(readOnly = true)
    public RecebimentoResponse buscar(Long id) {
        return repository.findById(id)
                .map(this::paraResponse)
                .orElseThrow(() -> new RegistroNaoEncontradoException("Recebimento não encontrado."));
    }

    private RecebimentoResponse paraResponse(Recebimento r) {
        return new RecebimentoResponse(
                r.getId(),
                r.getCliente().getId(),
                r.getCliente().getNome(),
                Dinheiro.duasCasas(r.getValor()),
                r.getDataRecebimento(),
                r.getInformacoesAdicionais()
        );
    }
}
