package com.GFinance.backend.repository;

import com.GFinance.backend.model.Saida;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface SaidaRepository extends JpaRepository<Saida, Long> {

    List<Saida> findAllByOrderByDataSaidaDescIdDesc();

    @Query("SELECT COALESCE(SUM(s.valor), 0) FROM Saida s " +
            "WHERE s.dataSaida BETWEEN :inicio AND :fim")
    BigDecimal somarPorPeriodo(@Param("inicio") LocalDate inicio, @Param("fim") LocalDate fim);
}