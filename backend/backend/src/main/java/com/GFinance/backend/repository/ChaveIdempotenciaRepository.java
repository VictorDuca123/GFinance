package com.GFinance.backend.repository;

import com.GFinance.backend.model.ChaveIdempotencia;
import com.GFinance.backend.model.ChaveIdempotenciaId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

public interface ChaveIdempotenciaRepository extends JpaRepository<ChaveIdempotencia, ChaveIdempotenciaId> {

    @Query(value = "SELECT * FROM idempotency_keys " +
            "WHERE idempotency_key = :chave AND route = :rota " +
            "AND created_at >= LOCALTIMESTAMP - INTERVAL '24 hours'", nativeQuery = true)
    Optional<ChaveIdempotencia> buscarValida(@Param("chave") String chave, @Param("rota") String rota);

    @Transactional
    @Modifying
    @Query(value = "INSERT INTO idempotency_keys " +
            "(idempotency_key, route, request_hash, response_status, response_body) " +
            "VALUES (:chave, :rota, :hash, 0, '')", nativeQuery = true)
    void reservar(@Param("chave") String chave, @Param("rota") String rota, @Param("hash") String hash);

    @Transactional
    @Modifying
    @Query(value = "UPDATE idempotency_keys SET response_status = :status, response_body = :corpo " +
            "WHERE idempotency_key = :chave AND route = :rota", nativeQuery = true)
    void registrarResposta(@Param("chave") String chave, @Param("rota") String rota,
                           @Param("status") int status, @Param("corpo") String corpo);

    @Transactional
    @Modifying
    @Query(value = "DELETE FROM idempotency_keys " +
            "WHERE idempotency_key = :chave AND route = :rota " +
            "AND created_at < LOCALTIMESTAMP - INTERVAL '24 hours'", nativeQuery = true)
    void apagarSeExpirada(@Param("chave") String chave, @Param("rota") String rota);

    @Transactional
    @Modifying
    @Query(value = "DELETE FROM idempotency_keys WHERE created_at < LOCALTIMESTAMP - INTERVAL '24 hours'",
            nativeQuery = true)
    int apagarExpiradas();
}
