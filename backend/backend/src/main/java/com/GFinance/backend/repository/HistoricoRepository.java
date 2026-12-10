package com.GFinance.backend.repository;

import com.GFinance.backend.model.Historico;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;

public interface HistoricoRepository extends JpaRepository<Historico, Long> {

    @Query(value = "SELECT h FROM Historico h JOIN FETCH h.responsavel " +
            "WHERE h.dataHora >= :inicio AND h.dataHora < :fim " +
            "ORDER BY h.dataHora DESC, h.id DESC",
            countQuery = "SELECT COUNT(h) FROM Historico h " +
                    "WHERE h.dataHora >= :inicio AND h.dataHora < :fim")
    Page<Historico> buscarPorPeriodo(@Param("inicio") LocalDateTime inicio,
                                     @Param("fim") LocalDateTime fim,
                                     Pageable pagina);

    @Modifying
    @Query("DELETE FROM Historico h WHERE h.tipoRegistro = :tipo AND h.idRegistro IN :ids")
    int excluirDosRegistros(@Param("tipo") String tipo, @Param("ids") Collection<Long> ids);

    /** A exclusão é feita pela aplicação (o gatilho do banco só cobre inclusão e edição). */
    @Modifying
    @Query(value = "INSERT INTO historico (id_responsavel, acao, tipo_registro, id_registro, data_hora) " +
            "VALUES (:responsavel, 'EXCLUSAO', :tipo, :id, LOCALTIMESTAMP(0))", nativeQuery = true)
    void registrarExclusao(@Param("responsavel") Long responsavelId, @Param("tipo") String tipo,
                           @Param("id") Long idRegistro);
}
