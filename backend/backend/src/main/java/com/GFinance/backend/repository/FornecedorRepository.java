package com.GFinance.backend.repository;

import com.GFinance.backend.model.Fornecedor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FornecedorRepository extends JpaRepository<Fornecedor, Long> {

    @Query(value = "SELECT * FROM fornecedor " +
            "WHERE unaccent(lower(nome)) LIKE '%' || unaccent(lower(:texto)) || '%' ESCAPE '\\' " +
            "ORDER BY nome, id_fornecedor", nativeQuery = true)
    List<Fornecedor> buscarPorNome(@Param("texto") String textoLiteral);
}
