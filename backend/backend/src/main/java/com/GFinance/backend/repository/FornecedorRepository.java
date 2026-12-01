package com.GFinance.backend.repository;

import com.GFinance.backend.model.Fornecedor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FornecedorRepository extends JpaRepository<Fornecedor, Long> {

    List<Fornecedor> findByNomeContainingIgnoreCaseOrderByNomeAsc(String texto);
}
