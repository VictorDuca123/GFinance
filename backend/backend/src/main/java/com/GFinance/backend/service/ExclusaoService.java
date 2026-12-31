package com.GFinance.backend.service;

import com.GFinance.backend.dto.ExclusaoDeLancamentoRequest;
import com.GFinance.backend.dto.ExclusaoRequest;
import com.GFinance.backend.model.Cliente;
import com.GFinance.backend.model.Fornecedor;
import com.GFinance.backend.model.Responsavel;
import com.GFinance.backend.repository.ClienteRepository;
import com.GFinance.backend.repository.FornecedorRepository;
import com.GFinance.backend.repository.HistoricoRepository;
import com.GFinance.backend.repository.RecebimentoRepository;
import com.GFinance.backend.repository.SaidaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Exclusão de clientes, fornecedores e lançamentos avulsos (uma entrada ou uma saída), sempre com a senha de exclusão.
 * <ul>
 *   <li>Sem marcar nada: só o cadastro sai. As entradas/saídas continuam nos relatórios, sem dono.</li>
 *   <li>{@code deleteReports}: as entradas/saídas dele também saem, e os valores somem dos relatórios.</li>
 *   <li>{@code deleteRecords}: as linhas dele (e das entradas/saídas dele) saem do histórico.</li>
 * </ul>
 * A própria exclusão sempre fica registrada no histórico.
 */
@Service
public class ExclusaoService {

    private static final Logger log = LoggerFactory.getLogger(ExclusaoService.class);

    private final SenhaDeExclusaoService senha;
    private final ResponsavelService responsavelService;
    private final ClienteService clienteService;
    private final FornecedorService fornecedorService;
    private final ClienteRepository clienteRepository;
    private final FornecedorRepository fornecedorRepository;
    private final RecebimentoRepository recebimentoRepository;
    private final SaidaRepository saidaRepository;
    private final HistoricoRepository historicoRepository;

    public ExclusaoService(SenhaDeExclusaoService senha, ResponsavelService responsavelService,
                           ClienteService clienteService, FornecedorService fornecedorService,
                           ClienteRepository clienteRepository, FornecedorRepository fornecedorRepository,
                           RecebimentoRepository recebimentoRepository, SaidaRepository saidaRepository,
                           HistoricoRepository historicoRepository) {
        this.senha = senha;
        this.responsavelService = responsavelService;
        this.clienteService = clienteService;
        this.fornecedorService = fornecedorService;
        this.clienteRepository = clienteRepository;
        this.fornecedorRepository = fornecedorRepository;
        this.recebimentoRepository = recebimentoRepository;
        this.saidaRepository = saidaRepository;
        this.historicoRepository = historicoRepository;
    }

    @Transactional(noRollbackFor = SenhaDeExclusaoInvalidaException.class)
    public void excluirCliente(Long id, ExclusaoRequest pedido) {
        senha.conferir(pedido.password());
        Responsavel responsavel = responsavelService.buscarAtivo(pedido.responsibleId());
        Cliente cliente = clienteService.buscarEntidade(id);

        List<Long> entradas = recebimentoRepository.idsPorCliente(id);
        if (pedido.deleteRecords()) {
            historicoRepository.excluirDosRegistros("CLIENTE", List.of(id));
            if (!entradas.isEmpty()) {
                historicoRepository.excluirDosRegistros("RECEBIMENTO", entradas);
            }
        }
        if (pedido.deleteReports()) {
            recebimentoRepository.excluirPorCliente(id);
        } else {
            recebimentoRepository.desvincularDoCliente(id);
        }
        clienteRepository.delete(cliente);
        clienteRepository.flush();
        historicoRepository.registrarExclusao(responsavel.getId(), "CLIENTE", id);
        log.info("Cliente id={} excluído (entradas: {}, apagar histórico: {}, apagar dos relatórios: {}).",
                id, entradas.size(), pedido.deleteRecords(), pedido.deleteReports());
    }

    @Transactional(noRollbackFor = SenhaDeExclusaoInvalidaException.class)
    public void excluirFornecedor(Long id, ExclusaoRequest pedido) {
        senha.conferir(pedido.password());
        Responsavel responsavel = responsavelService.buscarAtivo(pedido.responsibleId());
        Fornecedor fornecedor = fornecedorService.buscarEntidade(id);

        List<Long> saidas = saidaRepository.idsPorFornecedor(id);
        if (pedido.deleteRecords()) {
            historicoRepository.excluirDosRegistros("FORNECEDOR", List.of(id));
            if (!saidas.isEmpty()) {
                historicoRepository.excluirDosRegistros("SAIDA", saidas);
            }
        }
        if (pedido.deleteReports()) {
            saidaRepository.excluirPorFornecedor(id);
        } else {
            saidaRepository.desvincularDoFornecedor(id);
        }
        fornecedorRepository.delete(fornecedor);
        fornecedorRepository.flush();
        historicoRepository.registrarExclusao(responsavel.getId(), "FORNECEDOR", id);
        log.info("Fornecedor id={} excluído (saídas: {}, apagar histórico: {}, apagar dos relatórios: {}).",
                id, saidas.size(), pedido.deleteRecords(), pedido.deleteReports());
    }

    /** Apaga uma entrada. O valor sai dos relatórios e volta a contar no que falta o cliente pagar. */
    @Transactional(noRollbackFor = SenhaDeExclusaoInvalidaException.class)
    public void excluirEntrada(Long id, ExclusaoDeLancamentoRequest pedido) {
        senha.conferir(pedido.password());
        Responsavel responsavel = responsavelService.buscarAtivo(pedido.responsibleId());
        if (recebimentoRepository.excluirPorId(id) == 0) {
            throw new RegistroNaoEncontradoException("Esta entrada não existe mais. Ela pode já ter sido apagada.");
        }
        historicoRepository.registrarExclusao(responsavel.getId(), "RECEBIMENTO", id);
        log.info("Entrada id={} apagada.", id);
    }

    /** Apaga uma saída. O valor sai dos relatórios e do total pago ao fornecedor. */
    @Transactional(noRollbackFor = SenhaDeExclusaoInvalidaException.class)
    public void excluirSaida(Long id, ExclusaoDeLancamentoRequest pedido) {
        senha.conferir(pedido.password());
        Responsavel responsavel = responsavelService.buscarAtivo(pedido.responsibleId());
        if (saidaRepository.excluirPorId(id) == 0) {
            throw new RegistroNaoEncontradoException("Esta saída não existe mais. Ela pode já ter sido apagada.");
        }
        historicoRepository.registrarExclusao(responsavel.getId(), "SAIDA", id);
        log.info("Saída id={} apagada.", id);
    }
}
