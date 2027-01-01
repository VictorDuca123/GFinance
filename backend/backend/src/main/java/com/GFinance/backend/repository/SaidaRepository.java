package com.GFinance.backend.repository;

import com.GFinance.backend.model.Saida;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface SaidaRepository extends JpaRepository<Saida, Long> {

    @Query("SELECT s FROM Saida s LEFT JOIN FETCH s.fornecedor JOIN FETCH s.responsavel " +
            "WHERE (:inicio IS NULL OR s.dataSaida >= :inicio) " +
            "AND (:fim IS NULL OR s.dataSaida <= :fim) " +
            "ORDER BY s.dataSaida DESC, s.id DESC")
    List<Saida> filtrar(@Param("inicio") LocalDate inicio, @Param("fim") LocalDate fim);

    @Query("SELECT COALESCE(SUM(s.valor), 0) FROM Saida s " +
            "WHERE s.dataSaida BETWEEN :inicio AND :fim")
    BigDecimal somarPorPeriodo(@Param("inicio") LocalDate inicio, @Param("fim") LocalDate fim);

    @Query("SELECT COALESCE(SUM(s.valor), 0) FROM Saida s WHERE s.fornecedor.id = :fornecedorId")
    BigDecimal somarPorFornecedor(@Param("fornecedorId") Long fornecedorId);

    @Query("SELECT new com.GFinance.backend.repository.TotalPorId(s.fornecedor.id, SUM(s.valor)) " +
            "FROM Saida s WHERE s.fornecedor IS NOT NULL GROUP BY s.fornecedor.id")
    List<TotalPorId> somarPorTodosOsFornecedores();

    @Query("SELECT s.id FROM Saida s WHERE s.fornecedor.id = :fornecedorId")
    List<Long> idsPorFornecedor(@Param("fornecedorId") Long fornecedorId);

    @Modifying
    @Query("DELETE FROM Saida s WHERE s.fornecedor.id = :fornecedorId")
    int excluirPorFornecedor(@Param("fornecedorId") Long fornecedorId);

    @Modifying
    @Query("UPDATE Saida s SET s.fornecedor = NULL WHERE s.fornecedor.id = :fornecedorId")
    int desvincularDoFornecedor(@Param("fornecedorId") Long fornecedorId);

    /** Apaga um só. Devolve 0 se ele já não existia (ex.: duas pessoas apagando ao mesmo tempo). */
    @Modifying
    @Query("DELETE FROM Saida s WHERE s.id = :id")
    int excluirPorId(@Param("id") Long id);
}
