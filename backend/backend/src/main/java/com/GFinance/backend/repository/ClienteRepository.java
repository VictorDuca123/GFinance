package com.GFinance.backend.repository;

import com.GFinance.backend.model.Cliente;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {

    @Query(value = "SELECT * FROM cliente " +
            "WHERE unaccent(lower(nome)) LIKE '%' || unaccent(lower(:texto)) || '%' ESCAPE '\\' " +
            "ORDER BY nome, id_cliente", nativeQuery = true)
    List<Cliente> buscarPorNome(@Param("texto") String textoLiteral);
}
