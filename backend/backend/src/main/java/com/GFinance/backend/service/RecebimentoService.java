package com.GFinance.backend.service;

import com.GFinance.backend.dto.RecebimentoRequest;
import com.GFinance.backend.dto.RecebimentoResponse;
import com.GFinance.backend.model.Cliente;
import com.GFinance.backend.model.Recebimento;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.RecebimentoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Service
public class RecebimentoService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final String TIPO = "RECEBIMENTO";

    private final RecebimentoRepository repository;
    private final ClienteService clienteService;
    private final ResponsavelService responsavelService;
    private final IdempotenciaService idempotenciaService;

    public RecebimentoService(RecebimentoRepository repository, ClienteService clienteService,
                              ResponsavelService responsavelService, IdempotenciaService idempotenciaService) {
        this.repository = repository;
        this.clienteService = clienteService;
        this.responsavelService = responsavelService;
        this.idempotenciaService = idempotenciaService;
    }

    @Transactional
    public RecebimentoResponse criar(RecebimentoRequest dados, String chave) {
        Optional<Long> jaCriado = idempotenciaService.buscar(chave, TIPO);
        if (jaCriado.isPresent()) {
            return buscar(jaCriado.get());
        }
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Cliente cliente = clienteService.buscarEntidade(dados.clienteId());
        Recebimento recebimento = new Recebimento();
        recebimento.setCliente(cliente);
        recebimento.setValor(dados.valor());
        recebimento.setDataRecebimento(dados.dataRecebimento());
        recebimento.setInformacoesAdicionais(dados.informacoesAdicionais());
        recebimento.setResponsavel(responsavel);
        recebimento.setDataHoraRegistro(LocalDateTime.now(FUSO));
        Recebimento salvo = repository.save(recebimento);
        idempotenciaService.registrar(chave, TIPO, salvo.getId());
        return paraResponse(salvo);
    }

    @Transactional(readOnly = true)
    public List<RecebimentoResponse> listar(Long clienteId) {
        List<Recebimento> lista = (clienteId == null)
                ? repository.findAllByOrderByDataRecebimentoDescIdDesc()
                : repository.findByClienteIdOrderByDataRecebimentoDescIdDesc(clienteId);
        return lista.stream().map(this::paraResponse).toList();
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
                r.getValor(),
                r.getDataRecebimento(),
                r.getInformacoesAdicionais(),
                r.getDataHoraRegistro(),
                r.getResponsavel().getId(),
                r.getResponsavel().getNome()
        );
    }
}