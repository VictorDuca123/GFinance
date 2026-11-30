package com.GFinance.backend.repository;

import com.GFinance.backend.model.Recebimento;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface RecebimentoRepository extends JpaRepository<Recebimento, Long> {

    /** Lista com filtros opcionais: o filtro que vier null é ignorado. */
    @Query("SELECT r FROM Recebimento r JOIN FETCH r.cliente " +
            "WHERE (:clienteId IS NULL OR r.cliente.id = :clienteId) " +
            "AND (:inicio IS NULL OR r.dataRecebimento >= :inicio) " +
            "AND (:fim IS NULL OR r.dataRecebimento <= :fim) " +
            "ORDER BY r.dataRecebimento DESC, r.id DESC")
    List<Recebimento> filtrar(@Param("clienteId") Long clienteId,
                              @Param("inicio") LocalDate inicio,
                              @Param("fim") LocalDate fim);

    @Query("SELECT COALESCE(SUM(r.valor), 0) FROM Recebimento r " +
            "WHERE r.dataRecebimento BETWEEN :inicio AND :fim")
    BigDecimal somarPorPeriodo(@Param("inicio") LocalDate inicio, @Param("fim") LocalDate fim);

    @Query("SELECT COALESCE(SUM(r.valor), 0) FROM Recebimento r WHERE r.cliente.id = :clienteId")
    BigDecimal somarPorCliente(@Param("clienteId") Long clienteId);

    /** Total recebido de cada cliente, numa consulta só (para a lista de clientes). */
    @Query("SELECT new com.GFinance.backend.repository.TotalPorId(r.cliente.id, SUM(r.valor)) " +
            "FROM Recebimento r GROUP BY r.cliente.id")
    List<TotalPorId> somarPorTodosOsClientes();
}
