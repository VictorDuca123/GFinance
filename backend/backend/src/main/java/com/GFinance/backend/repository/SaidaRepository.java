package com.GFinance.backend.repository;

import com.GFinance.backend.model.Saida;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface SaidaRepository extends JpaRepository<Saida, Long> {

    /** Lista com filtros opcionais de data: o filtro que vier null é ignorado. */
    @Query("SELECT s FROM Saida s JOIN FETCH s.fornecedor " +
            "WHERE (:inicio IS NULL OR s.dataSaida >= :inicio) " +
            "AND (:fim IS NULL OR s.dataSaida <= :fim) " +
            "ORDER BY s.dataSaida DESC, s.id DESC")
    List<Saida> filtrar(@Param("inicio") LocalDate inicio, @Param("fim") LocalDate fim);

    @Query("SELECT COALESCE(SUM(s.valor), 0) FROM Saida s " +
            "WHERE s.dataSaida BETWEEN :inicio AND :fim")
    BigDecimal somarPorPeriodo(@Param("inicio") LocalDate inicio, @Param("fim") LocalDate fim);

    @Query("SELECT COALESCE(SUM(s.valor), 0) FROM Saida s WHERE s.fornecedor.id = :fornecedorId")
    BigDecimal somarPorFornecedor(@Param("fornecedorId") Long fornecedorId);

    /** Total pago a cada fornecedor, numa consulta só (para a lista de fornecedores). */
    @Query("SELECT new com.GFinance.backend.repository.TotalPorId(s.fornecedor.id, SUM(s.valor)) " +
            "FROM Saida s GROUP BY s.fornecedor.id")
    List<TotalPorId> somarPorTodosOsFornecedores();
}
