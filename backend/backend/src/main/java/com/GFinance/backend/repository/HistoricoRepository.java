package com.GFinance.backend.repository;

import com.GFinance.backend.model.Historico;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface HistoricoRepository extends JpaRepository<Historico, Long> {

    /** Uma página do histórico entre duas datas/horas, do mais recente para o mais antigo. */
    @Query(value = "SELECT h FROM Historico h JOIN FETCH h.responsavel " +
            "WHERE h.dataHora >= :inicio AND h.dataHora < :fim " +
            "ORDER BY h.dataHora DESC, h.id DESC",
            countQuery = "SELECT COUNT(h) FROM Historico h " +
                    "WHERE h.dataHora >= :inicio AND h.dataHora < :fim")
    Page<Historico> buscarPorPeriodo(@Param("inicio") LocalDateTime inicio,
                                     @Param("fim") LocalDateTime fim,
                                     Pageable pagina);
}
