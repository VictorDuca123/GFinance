package com.GFinance.backend.repository;

import com.GFinance.backend.model.Cliente;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {

    // "Containing" = o nome contém o texto. "IgnoreCase" = não diferencia maiúsculas.
    List<Cliente> findByNomeContainingIgnoreCaseOrderByNomeAsc(String texto);
}
