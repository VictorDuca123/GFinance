package com.GFinance.backend.repository;

import com.GFinance.backend.model.Recebimento;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface RecebimentoRepository extends JpaRepository<Recebimento, Long> {

    List<Recebimento> findAllByOrderByDataRecebimentoDescIdDesc();

    List<Recebimento> findByClienteIdOrderByDataRecebimentoDescIdDesc(Long clienteId);

    @Query("SELECT COALESCE(SUM(r.valor), 0) FROM Recebimento r " +
            "WHERE r.dataRecebimento BETWEEN :inicio AND :fim")
    BigDecimal somarPorPeriodo(@Param("inicio") LocalDate inicio, @Param("fim") LocalDate fim);
}