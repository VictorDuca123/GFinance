package com.GFinance.backend.repository;

import com.GFinance.backend.model.Recebimento;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface RecebimentoRepository extends JpaRepository<Recebimento, Long> {

    @Query("SELECT r FROM Recebimento r LEFT JOIN FETCH r.cliente JOIN FETCH r.responsavel " +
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

    @Query("SELECT new com.GFinance.backend.repository.TotalPorId(r.cliente.id, SUM(r.valor)) " +
            "FROM Recebimento r WHERE r.cliente IS NOT NULL GROUP BY r.cliente.id")
    List<TotalPorId> somarPorTodosOsClientes();

    @Query("SELECT r.id FROM Recebimento r WHERE r.cliente.id = :clienteId")
    List<Long> idsPorCliente(@Param("clienteId") Long clienteId);

    @Modifying
    @Query("DELETE FROM Recebimento r WHERE r.cliente.id = :clienteId")
    int excluirPorCliente(@Param("clienteId") Long clienteId);

    @Modifying
    @Query("UPDATE Recebimento r SET r.cliente = NULL WHERE r.cliente.id = :clienteId")
    int desvincularDoCliente(@Param("clienteId") Long clienteId);

    /** Apaga um só. Devolve 0 se ele já não existia (ex.: duas pessoas apagando ao mesmo tempo). */
    @Modifying
    @Query("DELETE FROM Recebimento r WHERE r.id = :id")
    int excluirPorId(@Param("id") Long id);
}
