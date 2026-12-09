package com.GFinance.backend.repository;

import com.GFinance.backend.model.SessaoDeAparelho;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface SessaoDeAparelhoRepository extends JpaRepository<SessaoDeAparelho, Long> {

    Optional<SessaoDeAparelho> findByHashDoToken(String hashDoToken);

    @Modifying
    @Query("UPDATE SessaoDeAparelho s SET s.revogadaEm = :agora "
            + "WHERE s.usuario.id = :usuarioId AND s.revogadaEm IS NULL")
    int revogarTodasDoUsuario(@Param("usuarioId") Long usuarioId, @Param("agora") LocalDateTime agora);

    /** Apaga sessões vencidas ou revogadas há mais tempo que o limite (não servem mais para nada). */
    @Modifying
    @Query("DELETE FROM SessaoDeAparelho s WHERE s.expiraEm < :limite OR s.revogadaEm < :limite")
    int apagarAntigas(@Param("limite") LocalDateTime limite);
}
