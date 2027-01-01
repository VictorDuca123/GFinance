package com.GFinance.backend.service;

import com.GFinance.backend.dto.RecebimentoRequest;
import com.GFinance.backend.dto.RecebimentoResponse;
import com.GFinance.backend.model.Cliente;
import com.GFinance.backend.model.Recebimento;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.DuplicadoRepository;
import com.GFinance.backend.repository.RecebimentoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Service
public class RecebimentoService {

    public static final String NOME_CLIENTE_EXCLUIDO = "Cliente excluído";

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final RecebimentoRepository repository;
    private final ClienteService clienteService;
    private final ResponsavelService responsavelService;
    private final DuplicadoService duplicados;

    public RecebimentoService(RecebimentoRepository repository, ClienteService clienteService,
                              ResponsavelService responsavelService, DuplicadoService duplicados) {
        this.repository = repository;
        this.clienteService = clienteService;
        this.responsavelService = responsavelService;
        this.duplicados = duplicados;
    }

    @Transactional
    public RecebimentoResponse criar(RecebimentoRequest dados) {
        LocalDateTime agora = LocalDateTime.now(FUSO).withNano(0);
        Responsavel responsavel = responsavelService.buscarAtivo(dados.responsibleId());
        Cliente cliente = clienteService.buscarEntidade(dados.clientId());
        BigDecimal pendente = Dinheiro.duasCasas(dados.valorPendente());
        BigDecimal recebido = Dinheiro.duasCasas(dados.valorRecebido());

        // Regra da entrada: dívida depois = max(dívida atual - recebido, 0) + pendente lançado.
        // O recebido abate só o que o cliente já devia; o pendente novo só cai nas próximas entradas.
        if (pendente.signum() > 0) {
            BigDecimal jaRecebido = Dinheiro.duasCasas(repository.somarPorCliente(cliente.getId()));
            BigDecimal pendenteDepois = clienteService.pendenteAtual(cliente).subtract(recebido)
                    .max(BigDecimal.ZERO).add(pendente);
            // A edição do cliente fica no histórico pelo gatilho do banco.
            clienteService.definirPendente(cliente, jaRecebido.add(recebido), pendenteDepois, responsavel);
        }

        if (recebido.signum() == 0) {
            return new RecebimentoResponse(null, cliente.getId(), cliente.getNome(), BigDecimal.ZERO.setScale(2),
                    pendente, dados.date(), dados.additionalInfo(), dados.paymentMethod(),
                    responsavel.getNome(), agora.atZone(FUSO).toOffsetDateTime());
        }

        Recebimento recebimento = new Recebimento();
        recebimento.setCliente(cliente);
        recebimento.setValor(recebido);
        recebimento.setDataRecebimento(dados.date());
        recebimento.setInformacoesAdicionais(dados.additionalInfo());
        recebimento.setFormaDePagamento(dados.paymentMethod());
        recebimento.setResponsavel(responsavel);
        recebimento.setDataHoraRegistro(agora);
        Recebimento salvo = repository.save(recebimento);
        duplicados.manterSeConfirmado(dados.duplicateConfirmed(), DuplicadoRepository.ENTRADA, salvo.getId());
        return paraResponse(salvo, pendente);
    }

    @Transactional(readOnly = true)
    public List<RecebimentoResponse> listar(Long clienteId, LocalDate inicio, LocalDate fim) {
        Periodo.validar(inicio, fim);
        return repository.filtrar(clienteId, inicio, fim).stream().map(r -> paraResponse(r, BigDecimal.ZERO.setScale(2))).toList();
    }

    @Transactional(readOnly = true)
    public RecebimentoResponse buscar(Long id) {
        return repository.findById(id)
                .map(r -> paraResponse(r, BigDecimal.ZERO.setScale(2)))
                .orElseThrow(() -> new RegistroNaoEncontradoException("Recebimento não encontrado."));
    }

    private RecebimentoResponse paraResponse(Recebimento r, BigDecimal pendenteLancado) {
        return new RecebimentoResponse(
                r.getId(),
                r.getCliente() == null ? null : r.getCliente().getId(),
                r.getCliente() == null ? NOME_CLIENTE_EXCLUIDO : r.getCliente().getNome(),
                Dinheiro.duasCasas(r.getValor()),
                pendenteLancado,
                r.getDataRecebimento(),
                r.getInformacoesAdicionais(),
                r.getFormaDePagamento(),
                r.getResponsavel().getNome(),
                r.getDataHoraRegistro().atZone(FUSO).toOffsetDateTime()
        );
    }
}
